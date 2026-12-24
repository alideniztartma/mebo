package android.os;
import java.util.PriorityQueue;
/** Sanal zamanlı kuyruk: test saati elle ilerletir. */
public class Handler {
    private static final class Is implements Comparable<Is> {
        final long an, no; final Runnable r;
        Is(long an, long no, Runnable r) { this.an = an; this.no = no; this.r = r; }
        @Override public int compareTo(Is o) { return an != o.an ? Long.compare(an, o.an) : Long.compare(no, o.no); }
    }
    private final PriorityQueue<Is> kuyruk = new PriorityQueue<Is>();
    private long no;
    public boolean post(Runnable r) { return postDelayed(r, 0); }
    public boolean postDelayed(Runnable r, long ms) { kuyruk.add(new Is(SystemClock.simdi + ms, no++, r)); return true; }
    public void ilerlet(long ms) {
        long son = SystemClock.simdi + ms;
        while (!kuyruk.isEmpty() && kuyruk.peek().an <= son) { Is i = kuyruk.poll(); SystemClock.simdi = Math.max(SystemClock.simdi, i.an); i.r.run(); }
        SystemClock.simdi = son;
    }
}
