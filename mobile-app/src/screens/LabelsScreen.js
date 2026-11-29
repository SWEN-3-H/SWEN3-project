import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { api, statusOf } from '../api';
import { colors, LABEL_COLORS, DEFAULT_LABEL_COLOR } from '../theme';
import { Button, Card, ErrorText, LabelChip, ScreenTitle, Toast, inputStyle } from '../components';

const MAX_NAME = 20;

const byName = (a, b) => a.name.localeCompare(b.name);

/** Entspricht der Seite "Labels": anlegen, bearbeiten, loeschen, Farbe waehlen. */
export default function LabelsScreen() {
  const [labels, setLabels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState(DEFAULT_LABEL_COLOR);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const loaded = await api.findLabels();
      setLabels([...loaded].sort(byName));
    } catch (e) {
      const status = statusOf(e);
      setLoadError(
        status === 0 || status === -1
          ? 'Server not reachable. Check the address in Settings.'
          : 'Labels could not be loaded.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const trimmed = name.trim();

  const startEdit = (label) => {
    setEditing(label);
    setName(label.name);
    setSelectedColor(label.color || DEFAULT_LABEL_COLOR);
    setFormError(null);
  };

  const cancelEdit = () => {
    setEditing(null);
    setName('');
    setSelectedColor(DEFAULT_LABEL_COLOR);
    setFormError(null);
  };

  const handleSaveError = (status, current) => {
    if (status === 404 && current) {
      setLabels((list) => list.filter((l) => l.id !== current.id));
      cancelEdit();
      setFormError('This label no longer exists.');
      return;
    }
    if (status === 409) {
      setFormError('A label with this name already exists.');
    } else if (status === 0 || status === -1) {
      setFormError('Server not reachable.');
    } else if (status === 400) {
      setFormError('Invalid input.');
    } else {
      setFormError('Label could not be saved.');
    }
  };

  const submit = async () => {
    if (!trimmed || saving) {
      return;
    }
    setSaving(true);
    setFormError(null);

    if (editing) {
      const current = editing;
      try {
        const updated = await api.updateLabel(current.id, trimmed, selectedColor);
        setLabels((list) => list.map((l) => (l.id === updated.id ? updated : l)).sort(byName));
        cancelEdit();
        setToast('Label saved');
      } catch (e) {
        handleSaveError(statusOf(e), current);
      }
    } else {
      try {
        const created = await api.createLabel(trimmed, selectedColor);
        setLabels((list) => [...list, created].sort(byName));
        setName('');
        setToast('Label created');
      } catch (e) {
        handleSaveError(statusOf(e), null);
      }
    }
    setSaving(false);
  };

  const confirmDelete = (label) => {
    Alert.alert('Delete label?', `"${label.name}" will be removed from all documents.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteLabel(label.id);
            if (editing && editing.id === label.id) {
              cancelEdit();
            }
            setLabels((list) => list.filter((l) => l.id !== label.id));
            setToast('Label deleted');
          } catch (e) {
            setToast(statusOf(e) === 404 ? 'This label no longer exists.' : 'Label could not be deleted.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScreenTitle>Labels</ScreenTitle>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <Card title={editing ? 'Edit label' : 'New label'}>
          <TextInput
            style={inputStyle}
            placeholder={`Name (max. ${MAX_NAME} characters)`}
            value={name}
            onChangeText={(value) => setName(value.slice(0, MAX_NAME))}
            onSubmitEditing={submit}
            maxLength={MAX_NAME}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <View style={styles.palette}>
            {LABEL_COLORS.map((c) => (
              <Pressable
                key={c.value}
                onPress={() => setSelectedColor(c.value)}
                accessibilityLabel={c.name}
                style={[
                  styles.swatch,
                  { backgroundColor: c.value },
                  selectedColor === c.value && styles.swatchSelected,
                ]}
              >
                {selectedColor === c.value ? <Text style={styles.check}>✓</Text> : null}
              </Pressable>
            ))}
          </View>

          <ErrorText>{formError}</ErrorText>

          <View style={styles.rowButtons}>
            <Button title={editing ? 'Save' : 'Add'} onPress={submit} disabled={saving || !trimmed} />
            {editing ? <Button title="Cancel" kind="plain" onPress={cancelEdit} disabled={saving} /> : null}
          </View>
        </Card>

        <Card title="All labels">
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : loadError ? (
            <Text style={styles.error}>{loadError}</Text>
          ) : labels.length === 0 ? (
            <Text style={styles.placeholder}>No labels yet. Create the first one above.</Text>
          ) : (
            labels.map((label) => (
              <View key={label.id} style={styles.item}>
                <View style={{ flex: 1, flexDirection: 'row' }}>
                  <LabelChip name={label.name} color={label.color} />
                </View>
                <Pressable
                  onPress={() => startEdit(label)}
                  disabled={saving}
                  hitSlop={8}
                  accessibilityLabel={`Edit label ${label.name}`}
                >
                  <Text style={styles.action}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => confirmDelete(label)}
                  hitSlop={8}
                  accessibilityLabel={`Delete label ${label.name}`}
                >
                  <Text style={[styles.action, { color: colors.error }]}>Delete</Text>
                </Pressable>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
      <Toast message={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginRight: 10,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: { borderWidth: 3, borderColor: '#ffffff', elevation: 3, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  check: { color: '#fff', fontWeight: '800' },
  rowButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  action: { color: colors.primary, fontWeight: '600', marginLeft: 16, fontSize: 15 },
  placeholder: { color: colors.muted },
  error: { color: colors.error },
});
