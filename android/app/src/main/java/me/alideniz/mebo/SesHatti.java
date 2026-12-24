package me.alideniz.mebo;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.os.Handler;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;

import java.util.ArrayList;
import java.util.Locale;

/** Türkçe konuşma (TTS) ve dinleme (SpeechRecognizer). Hepsi arayüz iş parçacığında çağrılır. */
final class SesHatti {
    interface Dinleyici {
        void konusma(boolean suruyor);
        void soz(String metin, boolean son);
        void sozHata(String neden);
    }
    private static final int DINLEME_MS = 20000;

    private final Context ctx;
    private final Handler ui;
    private final Dinleyici dinleyici;

    private TextToSpeech tts;
    private boolean ttsHazir, ttsYok, konusuyor;
    private String bekleyen;
    private int soz;

    private SpeechRecognizer tanima;
    private String sonKismi = "";
    private int dinlemeNo;

    SesHatti(Context c, Handler ui, Dinleyici d) {
        ctx = c.getApplicationContext(); this.ui = ui; dinleyici = d;
        ttsKur();
    }

    /* ----------------------------- konuşma ------------------------------ */
    private void ttsKur() {
        try {
            tts = new TextToSpeech(ctx, new TextToSpeech.OnInitListener() {
                @Override public void onInit(final int durum) {
                    ui.post(new Runnable() { @Override public void run() { ttsHazirla(durum); } });
                }
            });
        } catch (RuntimeException e) { ttsYok = true; }
    }
    private void ttsHazirla(int durum) {
        if (tts == null) return;
        boolean ok = false;
        if (durum == TextToSpeech.SUCCESS) try {
            int d = tts.setLanguage(new Locale("tr", "TR"));
            ok = d != TextToSpeech.LANG_MISSING_DATA && d != TextToSpeech.LANG_NOT_SUPPORTED;
            tts.setPitch(1.45f);
            tts.setSpeechRate(1.05f);
            tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { olay(id, true); }
                @Override public void onDone(String id) { olay(id, false); }
                @Override public void onError(String id) { olay(id, false); }
                @Override public void onError(String id, int kod) { olay(id, false); }
                @Override public void onStop(String id, boolean yarida) { olay(id, false); }
            });
        } catch (RuntimeException e) { ok = false; }
        ttsHazir = ok; ttsYok = !ok;
        if (!ok) Log.w("Mebo", "Türkçe konuşma motoru yok (durum " + durum + ")");
        String b = bekleyen; bekleyen = null;
        if (b != null) konus(b);
    }
    private void olay(final String id, final boolean basladi) {
        ui.post(new Runnable() { @Override public void run() {
            if (!String.valueOf(soz).equals(id)) return;     // yerine yenisi geçmiş eski cümle
            bildir(basladi);
        } });
    }
    private void bildir(boolean k) { if (konusuyor != k) { konusuyor = k; dinleyici.konusma(k); } }

    void konus(String s) {
        if (s == null || s.trim().isEmpty()) return;
        // Türkçe ses yoksa başka dilin aksanıyla okumaktansa sessiz kal; yazı ekranda zaten var
        if (ttsYok || tts == null) { dinleyici.konusma(false); return; }
        if (!ttsHazir) { bekleyen = s; return; }
        int en = TextToSpeech.getMaxSpeechInputLength() - 1;
        if (s.length() > en) s = s.substring(0, en);
        String id = String.valueOf(++soz);
        int r = TextToSpeech.ERROR;
        try { r = tts.speak(s, TextToSpeech.QUEUE_FLUSH, null, id); } catch (RuntimeException e) { /* aşağıda */ }
        if (r != TextToSpeech.SUCCESS) { konusuyor = false; dinleyici.konusma(false); }
    }
    void sus() {
        bekleyen = null; soz++;
        if (tts != null && ttsHazir) try { tts.stop(); } catch (RuntimeException e) { /* motor kapanmış */ }
        bildir(false);
    }

    /* ----------------------------- dinleme ------------------------------ */
    void dinle() {
        sus();
        birak();
        if (!SpeechRecognizer.isRecognitionAvailable(ctx)) { dinleyici.sozHata("yok"); return; }
        final int no = ++dinlemeNo;
        sonKismi = "";
        try {
            tanima = SpeechRecognizer.createSpeechRecognizer(ctx);
            tanima.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle b) { }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float f) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onEvent(int i, Bundle b) { }
                @Override public void onPartialResults(Bundle b) {
                    if (no != dinlemeNo) return;
                    String s = ilk(b);
                    if (!s.isEmpty() && !s.equals(sonKismi)) { sonKismi = s; dinleyici.soz(s, false); }
                }
                @Override public void onResults(Bundle b) {
                    if (no != dinlemeNo) return;
                    String s = ilk(b);
                    if (s.isEmpty()) s = sonKismi;
                    birak();
                    if (s.isEmpty()) dinleyici.sozHata("anlasilmadi"); else dinleyici.soz(s, true);
                }
                @Override public void onError(int kod) {
                    if (no != dinlemeNo) return;
                    birak();
                    dinleyici.sozHata(neden(kod));
                }
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR");
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "tr-TR");
            i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, ctx.getPackageName());
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            // Komutlar kısa: sözün bittiğini uzun uzun bekleme
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 600L);
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 500L);
            tanima.startListening(i);
        } catch (RuntimeException e) { birak(); dinleyici.sozHata("baslamadi"); return; }
        // Bazı servisler hiç geri dönmüyor; mikrofon düğmesi takılı kalmasın
        ui.postDelayed(new Runnable() { @Override public void run() {
            if (no != dinlemeNo) return;
            birak();
            dinleyici.sozHata("zaman");
        } }, DINLEME_MS);
    }
    boolean dinliyor() { return tanima != null; }
    void birak() {
        SpeechRecognizer t = tanima;
        tanima = null; dinlemeNo++;
        if (t == null) return;
        try { t.cancel(); } catch (RuntimeException e) { /* servis kapanmış */ }
        try { t.destroy(); } catch (RuntimeException e) { /* aynı */ }
    }
    private static String ilk(Bundle b) {
        ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0).trim();
    }
    private static String neden(int kod) {
        switch (kod) {
            case 1: case 2: return "ag";
            case 3: return "mikrofon";
            case 6: return "sessiz";
            case 7: return "anlasilmadi";
            case 8: return "mesgul";
            case 9: return "izin";
            case 12: case 13: return "dil";
            default: return "hata-" + kod;
        }
    }

    void kapat() {
        birak();
        bekleyen = null; soz++;
        TextToSpeech t = tts;
        tts = null;
        if (t != null) try { t.stop(); t.shutdown(); } catch (RuntimeException e) { /* motor kapanmış */ }
    }
}
