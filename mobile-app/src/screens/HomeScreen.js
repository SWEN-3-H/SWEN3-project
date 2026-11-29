import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { api, statusOf } from '../api';
import { colors } from '../theme';
import { formatDate, sortLabels } from '../format';
import { Button, LabelChip, ScreenTitle, inputStyle } from '../components';

/** Entspricht der Seite "My Documents": Liste aller Dokumente plus Suche. */
export default function HomeScreen({ query, setQuery, onOpen }) {
  const [text, setText] = useState(query);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (term, spinner = true) => {
    if (spinner) {
      setLoading(true);
    }
    setError(null);
    const trimmed = term.trim();
    try {
      const docs = trimmed ? await api.search(trimmed) : await api.findAll();
      setDocuments(docs);
    } catch (e) {
      const status = statusOf(e);
      if (status === 0 || status === -1) {
        setError('Server not reachable. Check the address in Settings.');
      } else {
        setError(trimmed ? 'Search failed' : 'Could not load documents');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(query);
  }, []);

  const submit = () => {
    setQuery(text);
    load(text);
  };

  const onChangeText = (value) => {
    setText(value);
    if (value === '') {
      setQuery('');
      load('');
    }
  };

  const renderItem = ({ item }) => (
    <Pressable
      onPress={() => onOpen(item.id)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.filename}>{item.filename}</Text>
      <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
      {item.labels && item.labels.length > 0 ? (
        <View style={styles.chips}>
          {sortLabels(item.labels).map((label) => (
            <LabelChip key={label.id} name={label.name} color={label.color} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <ScreenTitle>My Documents</ScreenTitle>

      <View style={styles.searchRow}>
        <TextInput
          style={[inputStyle, styles.searchInput]}
          placeholder="Search"
          value={text}
          onChangeText={onChangeText}
          onSubmitEditing={submit}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button title="Search" onPress={submit} />
      </View>

      {loading ? (
        <ActivityIndicator style={styles.center} size="large" color={colors.primary} />
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Retry" onPress={() => load(query)} />
        </View>
      ) : (
        <FlatList
          data={documents}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          ListEmptyComponent={<Text style={styles.empty}>No documents yet.</Text>}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(query, false);
              }}
            />
          }
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  searchInput: { flex: 1, marginRight: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  errorText: { color: colors.error, textAlign: 'center', marginBottom: 12 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 32 },
  row: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filename: { fontSize: 16, fontWeight: '600', color: colors.text },
  date: { fontSize: 12, color: colors.muted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
});
