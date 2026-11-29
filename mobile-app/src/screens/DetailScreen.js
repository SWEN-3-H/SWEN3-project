import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { colors } from '../theme';
import { formatDate, sortLabels } from '../format';
import { Button, Card, ErrorText, LabelChip, Toast, inputStyle } from '../components';

function errorMessage(status) {
  switch (status) {
    case 0:
    case -1:
      return 'Server not reachable.';
    case 400:
      return 'Invalid input.';
    case 404:
      return 'This document no longer exists.';
    default:
      return 'Action failed.';
  }
}

/** Entspricht der Seite document-detail: Umbenennen, Loeschen, Labels, Summary. */
export default function DetailScreen({ id, onBack }) {
  const [state, setState] = useState('loading'); // loading | ready | notFound | error
  const [doc, setDoc] = useState(null);
  const [allLabels, setAllLabels] = useState([]);

  const [editing, setEditing] = useState(false);
  const [filename, setFilename] = useState('');
  const [saving, setSaving] = useState(false);
  const [renameError, setRenameError] = useState(null);

  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  const hasLoaded = useRef(false);

  const loadDocument = useCallback(async () => {
    try {
      const loaded = await api.findById(id);
      hasLoaded.current = true;
      setDoc(loaded);
      setState('ready');
    } catch (e) {
      const status = statusOf(e);
      if (hasLoaded.current) {
        // Seite war schon geladen (z. B. Pull-to-refresh): nur Meldung zeigen
        setState('ready');
        setToast(errorMessage(status));
      } else {
        setState(status === 404 ? 'notFound' : 'error');
      }
    }
  }, [id]);

  const loadAll = useCallback(async () => {
    setState('loading');
    setEditing(false);
    await loadDocument();
    try {
      setAllLabels(await api.findLabels());
    } catch (e) {
      setToast('Labels could not be loaded.');
    }
  }, [loadDocument]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const trimmed = filename.trim();
  const validation = trimmed === '' ? 'The filename must not be empty.' : filename.length > 255 ? 'Maximum 255 characters.' : null;

  const startEdit = () => {
    setFilename(doc.filename);
    setRenameError(null);
    setEditing(true);
  };

  const saveName = async () => {
    if (validation || saving) {
      return;
    }
    setSaving(true);
    try {
      setDoc(await api.updateFilename(doc.id, trimmed));
      setEditing(false);
      setToast('Filename saved');
    } catch (e) {
      setRenameError(errorMessage(statusOf(e)));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Delete document?', `"${doc.filename}" will be permanently deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteDocument(doc.id);
            onBack();
          } catch (e) {
            setToast(errorMessage(statusOf(e)));
          }
        },
      },
    ]);
  };

  const addLabel = async (label) => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      setDoc(await api.addLabel(doc.id, label.id));
    } catch (e) {
      setToast(errorMessage(statusOf(e)));
    } finally {
      setBusy(false);
    }
  };

  const removeLabel = async (label) => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      setDoc(await api.removeLabel(doc.id, label.id));
    } catch (e) {
      setToast(errorMessage(statusOf(e)));
    } finally {
      setBusy(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDocument();
    setRefreshing(false);
  };

  const backBar = (
    <Pressable onPress={onBack} style={styles.back} hitSlop={10}>
      <Text style={styles.backText}>{'‹ Back to list'}</Text>
    </Pressable>
  );

  if (state === 'loading') {
    return (
      <View style={styles.container}>
        {backBar}
        <ActivityIndicator style={styles.center} size="large" color={colors.primary} />
      </View>
    );
  }

  if (state === 'notFound' || state === 'error') {
    return (
      <View style={styles.container}>
        {backBar}
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {state === 'notFound' ? 'This document does not exist (anymore).' : 'The document could not be loaded.'}
          </Text>
          {state === 'error' ? <Button title="Retry" onPress={loadAll} /> : null}
        </View>
      </View>
    );
  }

  const assignedIds = new Set(doc.labels.map((l) => l.id));
  const availableLabels = sortLabels(allLabels.filter((l) => !assignedIds.has(l.id)));

  return (
    <View style={styles.container}>
      {backBar}
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <Card title="Filename">
          {editing ? (
            <View>
              <TextInput
                style={inputStyle}
                value={filename}
                onChangeText={setFilename}
                autoCapitalize="none"
                autoCorrect={false}
                onSubmitEditing={saveName}
              />
              <ErrorText>{validation || renameError}</ErrorText>
              <View style={styles.rowButtons}>
                <Button title="Save" onPress={saveName} disabled={saving || !!validation} />
                <Button title="Cancel" kind="plain" onPress={() => setEditing(false)} disabled={saving} />
              </View>
            </View>
          ) : (
            <View>
              <Text style={styles.filename}>{doc.filename}</Text>
              <View style={styles.rowButtons}>
                <Button title="Rename" kind="plain" onPress={startEdit} />
                <Button title="Delete" kind="danger" onPress={confirmDelete} />
              </View>
            </View>
          )}
        </Card>

        <Card title="Details">
          <Text style={styles.text}>
            <Text style={styles.bold}>Uploaded on: </Text>
            {formatDate(doc.createdAt)}
          </Text>
        </Card>

        <Card title="Labels">
          {doc.labels.length > 0 ? (
            <View style={styles.chips}>
              {sortLabels(doc.labels).map((label) => (
                <View key={label.id} style={styles.assigned}>
                  <LabelChip name={label.name} color={label.color} />
                  <Pressable
                    onPress={() => removeLabel(label)}
                    disabled={busy}
                    hitSlop={8}
                    accessibilityLabel={`Remove label ${label.name}`}
                    style={styles.remove}
                  >
                    <Text style={styles.removeText}>✕</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.placeholder}>No labels assigned.</Text>
          )}

          <Text style={styles.subTitle}>Add label</Text>
          {allLabels.length === 0 ? (
            <Text style={styles.placeholder}>No labels exist yet. Create labels in the Labels tab.</Text>
          ) : availableLabels.length === 0 ? (
            <Text style={styles.placeholder}>All labels are already assigned.</Text>
          ) : (
            <View style={styles.chips}>
              {availableLabels.map((label) => (
                <LabelChip
                  key={label.id}
                  name={'+ ' + label.name}
                  color={label.color}
                  onPress={busy ? undefined : () => addLabel(label)}
                />
              ))}
            </View>
          )}
        </Card>

        <Card title="Summary">
          {doc.summary ? (
            <Text selectable style={styles.text}>
              {doc.summary}
            </Text>
          ) : (
            <Text style={styles.placeholder}>No summary available yet. Pull down to refresh.</Text>
          )}
        </Card>
      </ScrollView>
      <Toast message={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  back: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  errorText: { color: colors.error, textAlign: 'center', marginBottom: 12 },
  filename: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 12 },
  rowButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  text: { fontSize: 15, color: colors.text, lineHeight: 22 },
  bold: { fontWeight: '700' },
  placeholder: { color: colors.muted, fontSize: 14 },
  subTitle: { marginTop: 16, marginBottom: 4, fontWeight: '700', color: colors.muted, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  assigned: { flexDirection: 'row', alignItems: 'center', marginRight: 6 },
  remove: { marginTop: 6, marginLeft: -2, paddingHorizontal: 6 },
  removeText: { color: colors.muted, fontSize: 16 },
});
