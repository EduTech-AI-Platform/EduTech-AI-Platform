package fa.training.assessmentservice.security;

import java.util.Set;
import java.util.function.Supplier;

final class LazyPermissions implements Supplier<Set<String>> {

    private final Supplier<Set<String>> loader;
    private volatile Set<String> value;

    LazyPermissions(Supplier<Set<String>> loader) {
        this.loader = loader;
    }

    @Override
    public Set<String> get() {
        Set<String> current = value;
        if (current == null) {
            synchronized (this) {
                current = value;
                if (current == null) {
                    current = Set.copyOf(loader.get());
                    value = current;
                }
            }
        }
        return current;
    }
}
