package at.fhtw.genaiworker.genai;

public class GenAiException extends RuntimeException {

    private final boolean retryLater;

    public GenAiException(String message, boolean retryLater) {
        super(message);
        this.retryLater = retryLater;
    }

    public GenAiException(String message, boolean retryLater, Throwable cause) {
        super(message, cause);
        this.retryLater = retryLater;
    }

    public boolean isRetryLater() {
        return retryLater;
    }
}
