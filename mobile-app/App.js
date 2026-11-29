import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StatusBar, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setBaseUrl } from './src/api';
import { guessDefaultServer } from './src/server';
import { colors } from './src/theme';
import HomeScreen from './src/screens/HomeScreen';
import DetailScreen from './src/screens/DetailScreen';
import UploadScreen from './src/screens/UploadScreen';
import LabelsScreen from './src/screens/LabelsScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const STORAGE_KEY = 'serverUrl';

// Entspricht der Seitenleiste der Website (Home, Upload, Labels) als Tab-Leiste.
const TABS = [
  { key: 'home', label: 'Home', icon: '🏠' },
  { key: 'upload', label: 'Upload', icon: '📤' },
  { key: 'labels', label: 'Labels', icon: '🏷️' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [serverUrl, setServerUrl] = useState('');
  const [tab, setTab] = useState('home');
  const [selectedId, setSelectedId] = useState(null);
  const [homeQuery, setHomeQuery] = useState('');

  useEffect(() => {
    (async () => {
      let url = null;
      try {
        url = await AsyncStorage.getItem(STORAGE_KEY);
      } catch (e) {
        // ohne gespeicherten Wert weitermachen
      }
      const effective = url || guessDefaultServer();
      setBaseUrl(effective);
      setServerUrl(effective);
      setReady(true);
    })();
  }, []);

  const saveServer = async (url) => {
    setBaseUrl(url);
    setServerUrl(url);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, url);
    } catch (e) {
      // Speichern ist nur eine Bequemlichkeit
    }
  };

  const selectTab = (key) => {
    setSelectedId(null);
    setTab(key);
  };

  let screen;
  if (!ready) {
    screen = <ActivityIndicator style={{ flex: 1 }} size="large" color={colors.primary} />;
  } else if (tab === 'home' && selectedId !== null) {
    screen = <DetailScreen key={selectedId} id={selectedId} onBack={() => setSelectedId(null)} />;
  } else if (tab === 'home') {
    screen = <HomeScreen query={homeQuery} setQuery={setHomeQuery} onOpen={setSelectedId} />;
  } else if (tab === 'upload') {
    screen = <UploadScreen onFinished={() => selectTab('home')} />;
  } else if (tab === 'labels') {
    screen = <LabelsScreen />;
  } else {
    screen = <SettingsScreen serverUrl={serverUrl} onSave={saveServer} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.content}>{screen}</View>
        <View style={styles.tabBar}>
          {TABS.map((t) => (
            <Pressable key={t.key} style={styles.tab} onPress={() => selectTab(t.key)}>
              <Text style={styles.tabIcon}>{t.icon}</Text>
              <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabIcon: { fontSize: 20 },
  tabLabel: { fontSize: 11, color: colors.muted, marginTop: 2 },
  tabLabelActive: { color: colors.primary, fontWeight: '700' },
});
