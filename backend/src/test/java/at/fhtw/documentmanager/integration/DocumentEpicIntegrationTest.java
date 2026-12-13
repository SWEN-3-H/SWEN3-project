package at.fhtw.documentmanager.integration;

import at.fhtw.documentmanager.dto.DocumentResponseDto;
import at.fhtw.documentmanager.dto.LabelResponseDto;
import at.fhtw.documentmanager.search.DocumentIndexEntry;
import at.fhtw.documentmanager.search.DocumentIndexRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.Arrays;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
@Testcontainers
class DocumentEpicIntegrationTest {

    private static final String FILENAME = "english-certificate-c1.pdf";
    private static final String RENAMED_FILENAME = "cambridge-c1-advanced.pdf";
    private static final String OCR_TEXT =
            "Cambridge English C1 Advanced Certificate. Candidate achieved an overall score of 195, Level C1.";
    private static final String SEARCH_TERM = "Cambridge";
    private static final String SUMMARY = "English language certificate at level C1 with an overall score of 195.";
    private static final String LABEL_NAME = "Certificate";

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Container
    static GenericContainer<?> rabbitmq = new GenericContainer<>("rabbitmq:4-management")
            .withEnv("RABBITMQ_DEFAULT_USER", "test")
            .withEnv("RABBITMQ_DEFAULT_PASS", "test")
            .withExposedPorts(5672)
            .waitingFor(Wait.forLogMessage(".*Server startup complete.*", 1));

    @Container
    static GenericContainer<?> minio = new GenericContainer<>("documentmanager-minio:2025-10-15")
            .withEnv("MINIO_ROOT_USER", "testuser")
            .withEnv("MINIO_ROOT_PASSWORD", "testpassword")
            .withCommand("server", "/data")
            .withExposedPorts(9000)
            .waitingFor(Wait.forHttp("/minio/health/ready").forPort(9000));

    @Container
    static GenericContainer<?> elasticsearch =
            new GenericContainer<>("docker.elastic.co/elasticsearch/elasticsearch:9.2.0")
                    .withEnv("discovery.type", "single-node")
                    .withEnv("xpack.security.enabled", "false")
                    .withEnv("ES_JAVA_OPTS", "-Xms512m -Xmx512m")
                    .withExposedPorts(9200)
                    .waitingFor(Wait.forHttp("/").forPort(9200));

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);

        registry.add("app.rabbitmq.uri", () ->
                "amqp://test:test@" + rabbitmq.getHost() + ":" + rabbitmq.getMappedPort(5672) + "/%2f");

        registry.add("app.minio.endpoint", () ->
                "http://" + minio.getHost() + ":" + minio.getMappedPort(9000));
        registry.add("app.minio.access-key", () -> "testuser");
        registry.add("app.minio.secret-key", () -> "testpassword");

        registry.add("spring.elasticsearch.uris", () ->
                "http://" + elasticsearch.getHost() + ":" + elasticsearch.getMappedPort(9200));
    }

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private DocumentIndexRepository indexRepository;

    @Test
    void uploadSearchSummarizeLabelRenameDeleteCertificate() {
        // 1. Upload
        ResponseEntity<DocumentResponseDto> upload =
                restTemplate.postForEntity("/api/documents", multipart(FILENAME), DocumentResponseDto.class);
        assertThat(upload.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long id = upload.getBody().id();
        assertThat(upload.getBody().filename()).isEqualTo(FILENAME);

        // 2. Load document
        ResponseEntity<DocumentResponseDto> loaded =
                restTemplate.getForEntity("/api/documents/" + id, DocumentResponseDto.class);
        assertThat(loaded.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(loaded.getBody().summary()).isNull();

        // 3. Search (simulated OCR worker)
        indexRepository.save(new DocumentIndexEntry(String.valueOf(id), FILENAME, OCR_TEXT));

        ResponseEntity<DocumentResponseDto[]> search = restTemplate.getForEntity(
                "/api/documents/search?q=" + SEARCH_TERM, DocumentResponseDto[].class);
        assertThat(search.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(Arrays.stream(search.getBody()).map(DocumentResponseDto::id)).contains(id);

        // 4. Summary (simulated GenAI worker)
        ResponseEntity<Void> summary = restTemplate.exchange("/api/documents/" + id + "/summary",
                HttpMethod.PUT, json(Map.of("summary", SUMMARY)), Void.class);
        assertThat(summary.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        loaded = restTemplate.getForEntity("/api/documents/" + id, DocumentResponseDto.class);
        assertThat(loaded.getBody().summary()).isEqualTo(SUMMARY);

        // 5. Create and assign label
        ResponseEntity<LabelResponseDto> label = restTemplate.postForEntity("/api/labels",
                json(Map.of("name", LABEL_NAME, "color", "#1E88E5")), LabelResponseDto.class);
        assertThat(label.getStatusCode()).isEqualTo(HttpStatus.CREATED);

        ResponseEntity<DocumentResponseDto> labelled = restTemplate.postForEntity(
                "/api/documents/" + id + "/labels/" + label.getBody().id(), null, DocumentResponseDto.class);
        assertThat(labelled.getBody().labels()).extracting(LabelResponseDto::name).containsExactly(LABEL_NAME);

        // 6. Rename
        ResponseEntity<DocumentResponseDto> renamed = restTemplate.exchange("/api/documents/" + id,
                HttpMethod.PUT, json(Map.of("filename", RENAMED_FILENAME)), DocumentResponseDto.class);
        assertThat(renamed.getBody().filename()).isEqualTo(RENAMED_FILENAME);

        // 7. Delete
        ResponseEntity<Void> deleted = restTemplate.exchange("/api/documents/" + id,
                HttpMethod.DELETE, null, Void.class);
        assertThat(deleted.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        ResponseEntity<String> afterDelete = restTemplate.getForEntity("/api/documents/" + id, String.class);
        assertThat(afterDelete.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(indexRepository.existsById(String.valueOf(id))).isFalse();
    }

    @Test
    void uploadRejectsNonPdfFiles() {
        ResponseEntity<String> response =
                restTemplate.postForEntity("/api/documents", multipart("notes.txt"), String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).contains("Only PDF files are allowed");
    }

    @Test
    void unknownDocumentReturnsNotFound() {
        ResponseEntity<String> response = restTemplate.getForEntity("/api/documents/999999", String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    private HttpEntity<MultiValueMap<String, Object>> multipart(String filename) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource("%PDF-1.4 test".getBytes()) {
            @Override
            public String getFilename() {
                return filename;
            }
        });

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        return new HttpEntity<>(body, headers);
    }

    private HttpEntity<Object> json(Object body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        return new HttpEntity<>(body, headers);
    }
}