package fa.training.courseservice.security;

import java.util.Set;
import java.util.function.Supplier;

public final class LazyPermissions implements Supplier<Set<String>> {

    private final Supplier<Set<String>> loader;
    private volatile Set<String> cached;

    public LazyPermissions(Supplier<Set<String>> loader) {
        this.loader = loader;
    }

    @Override
    public Set<String> get() {
        Set<String> result = cached;
        if (result == null) {
            synchronized (this) {
                result = cached;
                if (result == null) {
                    Set<String> loaded = loader.get();
                    result = loaded == null ? Set.of() : Set.copyOf(loaded);
                    cached = result;
                }
            }
        }
        return result;
    }
}
