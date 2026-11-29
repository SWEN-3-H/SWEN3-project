package at.fhtw.genaiworker.genai;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

@Service
public class BackendClient {

    private static final Logger log = LoggerFactory.getLogger(BackendClient.class);

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper mapper;
    private final String backendUrl;

    public BackendClient(ObjectMapper mapper, @Value("${app.backend.url}") String backendUrl) {
        this.mapper = mapper;
        this.backendUrl = backendUrl;
    }

    public void saveSummary(Long documentId, String summary) {
        try {
            String body = mapper.writeValueAsString(java.util.Map.of("summary", summary));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(backendUrl + "/api/documents/" + documentId + "/summary"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .PUT(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            log.info("Backend PUT summary documentId={} status={}", documentId, response.statusCode());
            if (response.statusCode() / 100 != 2) {
                boolean retry = response.statusCode() >= 500;
                throw new GenAiException("Backend rejected summary (status "
                        + response.statusCode() + ")", retry);
            }
        } catch (IOException e) {
            log.error("Backend not reachable for documentId={}", documentId, e);
            throw new GenAiException("Backend not reachable", true, e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new GenAiException("Interrupted while contacting backend", true, e);
        }
    }
}
