package at.fhtw.genaiworker.messaging;

public record IndexDocumentMessage(
        Long documentId,
        String fileName,
        String textObjectKey
) {
}