package at.fhtw.documentmanager.controller;

import at.fhtw.documentmanager.dto.ErrorResponse;
import at.fhtw.documentmanager.messaging.MessagingException;
import at.fhtw.documentmanager.search.SearchException;
import at.fhtw.documentmanager.service.DuplicateLabelException;
import at.fhtw.documentmanager.service.InvalidDocumentException;
import at.fhtw.documentmanager.service.ResourceNotFoundException;
import at.fhtw.documentmanager.storage.StorageException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> notFound(ResourceNotFoundException e) {
        log.warn("Not found: {}", e.getMessage());
        return error(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(InvalidDocumentException.class)
    public ResponseEntity<ErrorResponse> badRequest(InvalidDocumentException e) {
        log.warn("Invalid request: {}", e.getMessage());
        return error(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> validation(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .collect(Collectors.joining("; "));
        log.warn("Validation failed: {}", message);
        return error(HttpStatus.BAD_REQUEST, message);
    }

    @ExceptionHandler({
            MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class,
            MethodArgumentTypeMismatchException.class,
            HttpMessageNotReadableException.class
    })
    public ResponseEntity<ErrorResponse> malformedRequest(Exception e) {
        log.warn("Malformed request: {}", e.getMessage());
        return error(HttpStatus.BAD_REQUEST, "Malformed request: " + e.getMessage());
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponse> tooLarge(MaxUploadSizeExceededException e) {
        log.warn("Upload rejected: {}", e.getMessage());
        return error(HttpStatus.CONTENT_TOO_LARGE, "File exceeds the upload limit of 50 MB");
    }

    @ExceptionHandler(DuplicateLabelException.class)
    public ResponseEntity<ErrorResponse> duplicate(DuplicateLabelException e) {
        log.warn("Conflict: {}", e.getMessage());
        return error(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> integrity(DataIntegrityViolationException e) {
        log.warn("Data integrity violation: {}", e.getMostSpecificCause().getMessage());
        return error(HttpStatus.CONFLICT, "Request conflicts with existing data");
    }

    @ExceptionHandler(MessagingException.class)
    public ResponseEntity<ErrorResponse> messaging(MessagingException e) {
        log.error("Messaging failure", e);
        return error(HttpStatus.SERVICE_UNAVAILABLE, "Document processing is currently unavailable");
    }

    @ExceptionHandler(StorageException.class)
    public ResponseEntity<ErrorResponse> storage(StorageException e) {
        log.error("Document storage failure", e);
        return error(HttpStatus.SERVICE_UNAVAILABLE, "Document storage is currently unavailable");
    }

    @ExceptionHandler(SearchException.class)
    public ResponseEntity<ErrorResponse> search(SearchException e) {
        log.error("Search failure", e);
        return error(HttpStatus.SERVICE_UNAVAILABLE, "Search is currently unavailable");
    }

    private static ResponseEntity<ErrorResponse> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(new ErrorResponse(status.value(), message));
    }
}