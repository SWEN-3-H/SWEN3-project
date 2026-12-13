package at.fhtw.documentmanager.service;

import at.fhtw.documentmanager.messaging.DocumentUploadedMessage;
import at.fhtw.documentmanager.messaging.OcrMessageProducer;
import at.fhtw.documentmanager.model.Document;
import at.fhtw.documentmanager.model.Label;
import at.fhtw.documentmanager.repository.DocumentRepository;
import at.fhtw.documentmanager.repository.LabelRepository;
import at.fhtw.documentmanager.search.SearchService;
import at.fhtw.documentmanager.storage.DocumentStorageService;
import at.fhtw.documentmanager.storage.StorageException;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Locale;

@Slf4j
@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final LabelRepository labelRepository;
    private final OcrMessageProducer ocrMessageProducer;
    private final DocumentStorageService documentStorageService;
    private final SearchService searchService;

    public Document upload(MultipartFile file) {
        validateUpload(file);

        log.info(
                "Uploading document: filename={}, size={} bytes",
                file.getOriginalFilename(),
                file.getSize()
        );

        String objectKey = documentStorageService.store(file);

        Document document = new Document();
        document.setFilename(file.getOriginalFilename());
        document.setObjectKey(objectKey);

        Document saved;

        try {
            saved = documentRepository.save(document);
        } catch (RuntimeException databaseFailure) {
            try {
                documentStorageService.delete(objectKey);
            } catch (StorageException cleanupFailure) {
                databaseFailure.addSuppressed(cleanupFailure);

                log.error(
                        "Could not clean up PDF after database failure: objectKey={}",
                        objectKey,
                        cleanupFailure
                );
            }

            throw databaseFailure;
        }

        log.info(
                "Document saved: id={}, objectKey={}",
                saved.getId(),
                saved.getObjectKey()
        );

        ocrMessageProducer.sendDocumentUploaded(
                new DocumentUploadedMessage(
                        saved.getId(),
                        saved.getFilename(),
                        saved.getObjectKey()
                )
        );

        return saved;
    }

    public List<Document> findAll() {
        List<Document> documents = documentRepository.findAll();
        log.debug("Found {} documents", documents.size());
        return documents;
    }

    public Document findById(Long id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> {
                    log.warn("Document with id={} not found", id);
                    return new ResourceNotFoundException("Document", id);
                });
    }

    public Document updateFilename(Long id, String newFilename) {
        Document document = findById(id);
        String oldFilename = document.getFilename();
        document.setFilename(newFilename);
        Document saved = documentRepository.save(document);

        searchService.updateFilenameInIndex(id, newFilename);

        log.info("Document renamed: id={}, old='{}', new='{}'", id, oldFilename, newFilename);
        return saved;
    }

    public void delete(Long id) {
        Document document = findById(id);
        String objectKey = document.getObjectKey();

        if (objectKey != null && !objectKey.isBlank()) {
            documentStorageService.delete(objectKey);
            documentStorageService.delete("ocr-results/" + id + ".txt");
        }

        documentRepository.delete(document);
        searchService.removeFromIndex(id);

        log.info("Document deleted: id={}, objectKey={}", id, objectKey);
    }

    private void validateUpload(MultipartFile file) {
        String filename = file.getOriginalFilename();

        if (filename == null || filename.isBlank()) {
            log.warn("Upload rejected: filename is missing");
            throw new InvalidDocumentException("Filename must not be blank");
        }

        if (filename.length() > 255) {
            log.warn(
                    "Upload rejected: filenameLength={}, maximum=255",
                    filename.length()
            );
            throw new InvalidDocumentException(
                    "Filename must not exceed 255 characters"
            );
        }

        if (!filename.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            log.warn("Upload rejected: filename '{}' does not end with .pdf", filename);

            throw new InvalidDocumentException("Only PDF files are allowed");
        }

        String contentType = file.getContentType();

        if (contentType != null
                && !contentType.isBlank()
                && !"application/pdf".equalsIgnoreCase(contentType)
                && !"application/octet-stream".equalsIgnoreCase(contentType)) {
            log.warn(
                    "Upload rejected: unsupported contentType={}",
                    contentType
            );
            throw new InvalidDocumentException("Only PDF files are allowed");
        }
    }

    @Transactional
    public Document addLabel(Long documentId, Long labelId) {
        Document document = findById(documentId);

        Label label = labelRepository.findById(labelId)
                .orElseThrow(() -> {
                    log.warn("Label with id={} not found", labelId);
                    return new ResourceNotFoundException("Label", labelId);
                });

        if (document.getLabels().add(label)) {
            log.info("Label id={} assigned to document id={}", labelId, documentId);
        } else {
            log.debug("Label id={} already assigned to document id={}", labelId, documentId);
        }

        return document;
    }

    @Transactional
    public Document removeLabel(Long documentId, Long labelId) {
        Document document = findById(documentId);

        Label label = labelRepository.findById(labelId)
                .orElseThrow(() -> {
                    log.warn("Label with id={} not found", labelId);
                    return new ResourceNotFoundException("Label", labelId);
                });

        if (document.getLabels().remove(label)) {
            log.info("Label id={} removed from document id={}", labelId, documentId);
        } else {
            log.debug("Label id={} was not assigned to document id={}", labelId, documentId);
        }

        return document;
    }

    public void saveSummary(Long id, String summary) {
        Document document = findById(id);
        document.setSummary(summary);
        documentRepository.save(document);
        log.info("Summary stored: id={}, characters={}", id, summary.length());
    }
}