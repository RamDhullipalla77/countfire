import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import axios from 'axios';

const API_BASE = 'http://192.168.10.237:8091'; // Actual local IP for device connectivity



export default function App() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const pickDocument = async () => {
    let result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      multiple: true,
    });

    if (result.assets) {
      uploadFiles(result.assets);
    }
  };

  const uploadFiles = async (assets) => {
    setLoading(true);
    const formData = new FormData();
    assets.forEach(asset => {
      formData.append('files', {
        uri: asset.uri,
        name: asset.name,
        type: 'application/pdf',
      });
    });

    try {
      const response = await axios.post(`${API_BASE}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResults(response.data.results);
    } catch (error) {
      console.error(error);
      alert('Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>CAD Analyzer</Text>
      </View>

      <ScrollView style={styles.content}>
        <TouchableOpacity style={styles.uploadButton} onPress={pickDocument} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.uploadButtonText}>Upload CAD PDFs</Text>
          )}
        </TouchableOpacity>

        {results.map((file, idx) => (
          <View key={idx} style={styles.fileCard}>
            <Text style={styles.fileName}>{file.filename}</Text>
            {file.data.map((page, pIdx) => (
              <View key={pIdx} style={styles.pageInfo}>
                <Text style={styles.pageText}>Page {page.page}: {page.analysis.ink_density}% ink</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: '#1e293b',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#818cf8',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  uploadButton: {
    backgroundColor: '#6366f1',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 30,
  },
  uploadButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  fileCard: {
    backgroundColor: '#1e293b',
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
  },
  fileName: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  pageInfo: {
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 8,
    marginTop: 8,
  },
  pageText: {
    color: '#94a3b8',
    fontSize: 14,
  },
});
