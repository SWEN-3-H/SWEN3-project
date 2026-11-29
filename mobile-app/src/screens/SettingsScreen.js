import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, StyleSheet } from 'react-native';
import { api, setBaseUrl, statusOf } from '../api';
import { colors } from '../theme';
import { Button, Card, ScreenTitle, inputStyle } from '../components';

/** Serveradresse des Backends (Port 8080 auf dem Rechner, auf dem Docker laeuft). */
export default function SettingsScreen({ serverUrl, onSave }) {
  const [value, setValue] = useState(serverUrl);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }

  const save = () => {
    onSave(value.trim());
    setResult({ ok: true, text: 'Saved.' });
  };

  const test = async () => {
    // Fuer den Test die eingegebene Adresse verwenden und speichern.
    onSave(value.trim());
    setBaseUrl(value);
    setTesting(true);
    setResult(null);
    try {
      const docs = await api.findAll();
      setResult({ ok: true, text: `Connected. ${docs.length} document(s) found.` });
    } catch (e) {
      const status = statusOf(e);
      if (status === -1) {
        setResult({ ok: false, text: 'The address is not valid (example: http://192.168.0.10:8080).' });
      } else if (status === 0) {
        setResult({ ok: false, text: 'Server not reachable. Check the address, Wi-Fi and the firewall.' });
      } else if (status === -2) {
        setResult({ ok: false, text: 'The server answered, but not with the expected data.' });
      } else {
        setResult({ ok: false, text: `The server answered with status ${status}.` });
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenTitle>Settings</ScreenTitle>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Card title="Backend address">
          <TextInput
            style={inputStyle}
            value={value}
            onChangeText={setValue}
            placeholder="http://192.168.0.10:8080"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.hint}>
            Address of the REST server (port 8080) on the computer that runs Docker. Phone and computer must be on the
            same Wi-Fi.
          </Text>
          <View style={styles.row}>
            <Button title="Save" kind="plain" onPress={save} />
            <Button title={testing ? 'Testing...' : 'Test connection'} onPress={test} disabled={testing} />
          </View>
          {result ? (
            <Text style={[styles.result, { color: result.ok ? colors.success : colors.error }]}>{result.text}</Text>
          ) : null}
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  result: { marginTop: 12, fontSize: 14 },
});
