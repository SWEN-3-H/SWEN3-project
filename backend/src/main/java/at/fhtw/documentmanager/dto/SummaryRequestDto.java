package at.fhtw.documentmanager.dto;

import jakarta.validation.constraints.NotBlank;

public record SummaryRequestDto(@NotBlank String summary) {}
