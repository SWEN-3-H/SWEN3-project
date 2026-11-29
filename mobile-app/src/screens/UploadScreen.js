import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert, ActivityIndicator, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api, statusOf } from '../api';
import { colors } from '../theme';
import { Button, Card, ScreenTitle } from '../components';

const MAX_SIZE = 50 * 1024 * 1024;

function errorMessage(status) {
  switch (status) {
    case 0:
    case -1:
      return 'Server not reachable.';
    case 400:
      return 'Invalid request.';
    case 413:
      return 'File is too large.';
    default:
      return 'Upload failed.';
  }
}

/** Entspricht der Seite "Upload document": PDFs auswaehlen (nur PDF, max. 50 MB) und hochladen. */
export default function UploadScreen({ onFinished }) {
  // item: { key, uri, name, size, state: pending|uploading|done|error, message }
  const [items, setItems] = useState([]);
  const [rejected, setRejected] = useState([]);

  const uploading = items.some((i) => i.state === 'uploading');
  const canUpload = !uploading && items.some((i) => i.state === 'pending' || i.state === 'error');

  const pick = async () => {
    let result;
    try {
      result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });
    } catch (e) {
      setRejected(['The file picker could not be opened.']);
      return;
    }
    if (result.canceled || !result.assets) {
      return;
    }

    const errors = [];
    const accepted = [];
    for (const asset of result.assets) {
      const name = asset.name || 'document.pdf';
      const size = asset.size || 0;
      const isPdf = (asset.mimeType === 'application/pdf') || name.toLowerCase().endsWith('.pdf');
      const duplicate = [...items, ...accepted].some((i) => i.name === name && i.size === size);

      if (name.length > 255) {
        errors.push(`${name}: filename exceeds 255 characters.`);
      } else if (!isPdf) {
        errors.push(`${name}: only PDF files are allowed.`);
      } else if (size > MAX_SIZE) {
        errors.push(`${name}: file is larger than 50 MB.`);
      } else if (duplicate) {
        errors.push(`${name}: already in the list.`);
      } else {
        accepted.push({ key: `${name}-${size}-${Date.now()}`, uri: asset.uri, name, size, state: 'pending' });
      }
    }

    setRejected(errors);
    setItems((list) => [...list, ...accepted]);
  };

  const remove = (key) => {
    if (uploading) {
      return;
    }
    setItems((list) => list.filter((i) => i.key !== key));
  };

  const update = (key, patch) => {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  };

  const uploadAll = async () => {
    const queue = items.filter((i) => i.state === 'pending' || i.state === 'error');
    let failed = false;

    for (const item of queue) {
      update(item.key, { state: 'uploading', message: undefined });
      try {
        await api.upload(item);
        update(item.key, { state: 'done' });
      } catch (e) {
        failed = true;
        update(item.key, { state: 'error', message: errorMessage(statusOf(e)) });
      }
    }

    if (!failed) {
      Alert.alert('Documents uploaded', 'The documents were uploaded. The summary appears after a short time.', [
        {
          text: 'OK',
          onPress: () => {
            setItems([]);
            setRejected([]);
            onFinished();
          },
        },
      ]);
    }
  };

  const subtitle = (item) => {
    const mb = (item.size / 1024 / 1024).toFixed(2) + ' MB';
    if (item.state === 'uploading') return `${mb} - uploading...`;
    if (item.state === 'done') return `${mb} - done`;
    if (item.state === 'error') return `${mb} - ${item.message || 'Upload failed.'}`;
    return mb;
  };

  return (
    <View style={styles.container}>
      <ScreenTitle>Upload document</ScreenTitle>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Card>
          <Button title="Choose PDF files" onPress={pick} disabled={uploading} />
          <Text style={styles.hint}>PDF only, max. 50 MB</Text>
        </Card>

        {rejected.map((message) => (
          <Text key={message} style={styles.error}>
            {message}
          </Text>
        ))}

        {items.length > 0 ? (
          <Card title="Selected files">
            {items.map((item) => (
              <View key={item.key} style={styles.item}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={[styles.sub, item.state === 'error' && { color: colors.error }]}>
                    {subtitle(item)}
                  </Text>
                </View>
                {item.state === 'uploading' ? (
                  <ActivityIndicator color={colors.primary} />
                ) : item.state === 'pending' || item.state === 'error' ? (
                  <Pressable
                    onPress={() => remove(item.key)}
                    disabled={uploading}
                    hitSlop={10}
                    accessibilityLabel={`Remove ${item.name}`}
                  >
                    <Text style={styles.remove}>✕</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
            <Button title="Upload" onPress={uploadAll} disabled={!canUpload} style={{ marginTop: 12 }} />
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  hint: { color: colors.muted, textAlign: 'center', marginTop: 8, fontSize: 13 },
  error: { color: colors.error, fontSize: 13, marginBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  name: { fontSize: 15, color: colors.text },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  remove: { fontSize: 18, color: colors.muted, paddingHorizontal: 8 },
});
