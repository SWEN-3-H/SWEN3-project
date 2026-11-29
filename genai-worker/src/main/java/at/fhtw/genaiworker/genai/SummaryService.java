package at.fhtw.genaiworker.genai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import at.fhtw.genaiworker.messaging.IndexDocumentMessage;
import at.fhtw.genaiworker.storage.OcrResultStorageService;

@Service
public class SummaryService {

    private static final Logger log = LoggerFactory.getLogger(SummaryService.class);

    private final OcrResultStorageService storage;
    private final GeminiService gemini;
    private final BackendClient backend;

    public SummaryService(OcrResultStorageService storage, GeminiService gemini, BackendClient backend) {
        this.storage = storage;
        this.gemini = gemini;
        this.backend = backend;
    }

    public void process(IndexDocumentMessage msg) {
        log.info("Summary job started documentId={} file={}", msg.documentId(), msg.fileName());
        String text = storage.load(msg.textObjectKey());   // bitte an deine Signatur anpassen
        String summary = gemini.summarize(text);
        backend.saveSummary(msg.documentId(), summary);
        log.info("Summary job finished documentId={} ({} chars)", msg.documentId(), summary.length());
    }
}
