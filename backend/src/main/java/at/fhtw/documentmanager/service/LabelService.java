package at.fhtw.documentmanager.service;

import at.fhtw.documentmanager.model.Document;
import at.fhtw.documentmanager.model.Label;
import at.fhtw.documentmanager.repository.LabelRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class LabelService {

    private final LabelRepository labelRepository;

    @Transactional
    public Label create(String name, String color) {
        if (labelRepository.findByName(name).isPresent()) {
            log.warn("Label creation failed, name already exists: '{}'", name);
            throw new DuplicateLabelException(name);
        }
        Label label = new Label();
        label.setName(name);
        label.setColor(color);
        Label saved = labelRepository.save(label);
        log.info("Label created: id={}, name='{}'", saved.getId(), name);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Label> findAll() {
        List<Label> labels = labelRepository.findAll();
        log.debug("Loaded {} labels", labels.size());
        return labels;
    }

    @Transactional
    public Label update(Long id, String name, String color) {
        Label label = findLabel(id);
        if (labelRepository.existsByNameAndIdNot(name, id)) {
            log.warn("Label update failed, name already exists: '{}'", name);
            throw new DuplicateLabelException(name);
        }
        label.setName(name);
        label.setColor(color);
        log.info("Label updated: id={}", id);
        return label;
    }

    @Transactional
    public void delete(Long id) {
        Label label = findLabel(id);
        for (Document document : label.getDocuments()) {
            document.getLabels().remove(label);
        }
        labelRepository.delete(label);
        log.info("Label deleted: id={}", id);
    }

    private Label findLabel(Long id) {
        return labelRepository.findById(id).orElseThrow(() -> {
            log.warn("Label with id={} not found", id);
            return new ResourceNotFoundException("Label", id);
        });
    }
}