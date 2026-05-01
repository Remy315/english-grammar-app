/**
 * OCR Screen
 * Extract text from images using OCR
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import { Screen } from '@/components/Screen';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { FontAwesome6 } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import Toast from 'react-native-toast-message';
import { extractTextFromImage, getOCRSupportedLanguages } from '@/utils/api';

type OCRLanguage = 'eng' | 'chi_sim' | 'eng+chi_sim' | 'jpn' | 'kor';

export default function OCRScreen() {
  const router = useSafeRouter();
  
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [language, setLanguage] = useState<OCRLanguage>('eng+chi_sim');
  const [confidence, setConfidence] = useState<number>(0);

  // Pick image from gallery
  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        setExtractedText('');
        setConfidence(0);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      console.error('Image pick error:', error);
      Toast.show({
        type: 'error',
        text1: '选择图片失败',
        text2: '请重试',
      });
    }
  };

  // Take photo with camera
  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted') {
        Toast.show({
          type: 'error',
          text1: '相机权限未授予',
          text2: '请在设置中允许访问相机',
        });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        setExtractedText('');
        setConfidence(0);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      console.error('Camera error:', error);
      Toast.show({
        type: 'error',
        text1: '拍照失败',
        text2: '请重试',
      });
    }
  };

  // Extract text from image
  const handleExtractText = async () => {
    if (!selectedImage) {
      Toast.show({
        type: 'error',
        text1: '请先选择图片',
      });
      return;
    }

    setLoading(true);
    try {
      // Convert image to blob
      const response = await fetch(selectedImage);
      const blob = await response.blob();

      // Call OCR API
      const result = await extractTextFromImage(blob, language);
      
      if (result.success) {
        setExtractedText(result.text);
        setConfidence(result.confidence);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Toast.show({
          type: 'success',
          text1: '识别成功',
          text2: `置信度: ${Math.round(result.confidence)}%`,
        });
      }
    } catch (error: any) {
      console.error('OCR error:', error);
      Toast.show({
        type: 'error',
        text1: '识别失败',
        text2: error.message || '请重试',
      });
    } finally {
      setLoading(false);
    }
  };

  // Copy extracted text
  const handleCopyText = async () => {
    if (!extractedText) return;
    
    try {
      await Clipboard.setStringAsync(extractedText);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Toast.show({
        type: 'success',
        text1: '已复制到剪贴板',
      });
    } catch (error) {
      console.error('Copy error:', error);
      Toast.show({
        type: 'error',
        text1: '复制失败',
        text2: '请手动选择文本复制',
      });
    }
  };

  // Language options
  const languageOptions = [
    { code: 'eng', label: 'English' },
    { code: 'chi_sim', label: '中文简体' },
    { code: 'eng+chi_sim', label: '中英混合' },
    { code: 'jpn', label: '日本語' },
    { code: 'kor', label: '한국어' },
  ];

  return (
    <Screen safeAreaEdges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <FontAwesome6 name="arrow-left" size={18} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.title}>图片识别</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Image Preview */}
        <View style={styles.imageSection}>
          {selectedImage ? (
            <View style={styles.imageContainer}>
              <Image source={{ uri: selectedImage }} style={styles.image} />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={() => {
                  setSelectedImage(null);
                  setExtractedText('');
                  setConfidence(0);
                }}
              >
                <FontAwesome6 name="xmark" size={14} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.placeholderContainer}>
              <FontAwesome6 name="image" size={48} color="#D1D5DB" />
              <Text style={styles.placeholderText}>请选择或拍摄图片</Text>
            </View>
          )}
        </View>

        {/* Image Source Buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.sourceButton} onPress={pickImage}>
            <FontAwesome6 name="folder-open" size={20} color="#4F46E5" />
            <Text style={styles.sourceButtonText}>从相册选择</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.sourceButton} onPress={takePhoto}>
            <FontAwesome6 name="camera" size={20} color="#4F46E5" />
            <Text style={styles.sourceButtonText}>拍摄照片</Text>
          </TouchableOpacity>
        </View>

        {/* Language Selection */}
        <View style={styles.languageSection}>
          <Text style={styles.sectionLabel}>识别语言</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            style={styles.languageScroll}
          >
            {languageOptions.map((option) => (
              <TouchableOpacity
                key={option.code}
                style={[
                  styles.languageChip,
                  language === option.code && styles.languageChipActive,
                ]}
                onPress={() => setLanguage(option.code as OCRLanguage)}
              >
                <Text
                  style={[
                    styles.languageChipText,
                    language === option.code && styles.languageChipTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Extract Button */}
        <TouchableOpacity
          style={[
            styles.extractButton,
            (!selectedImage || loading) && styles.extractButtonDisabled,
          ]}
          onPress={handleExtractText}
          disabled={!selectedImage || loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <FontAwesome6 name="eye" size={16} color="#fff" />
              <Text style={styles.extractButtonText}>识别文字</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Results Section */}
        {extractedText ? (
          <View style={styles.resultSection}>
            <View style={styles.resultHeader}>
              <Text style={styles.resultTitle}>识别结果</Text>
              <View style={styles.confidenceBadge}>
                <Text style={styles.confidenceText}>
                  置信度 {Math.round(confidence)}%
                </Text>
              </View>
            </View>
            
            <View style={styles.resultCard}>
              <Text style={styles.extractedText}>{extractedText}</Text>
            </View>

            <TouchableOpacity
              style={styles.copyButton}
              onPress={handleCopyText}
            >
              <FontAwesome6 name="copy" size={16} color="#4F46E5" />
              <Text style={styles.copyButtonText}>复制文本</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Tips */}
        <View style={styles.tips}>
          <FontAwesome6 name="lightbulb" size={14} color="#F59E0B" />
          <Text style={styles.tipsText}>
            提示：拍摄时保持图片清晰，文字尽量水平
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  placeholder: {
    width: 36,
  },
  content: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  imageSection: {
    margin: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 250,
    borderRadius: 16,
    backgroundColor: '#fff',
  },
  removeImageButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderContainer: {
    height: 250,
    backgroundColor: '#fff',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },
  placeholderText: {
    marginTop: 12,
    fontSize: 14,
    color: '#9CA3AF',
  },
  buttonRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  sourceButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sourceButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4F46E5',
  },
  languageSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  languageScroll: {
    flexDirection: 'row',
  },
  languageChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 8,
  },
  languageChipActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  languageChipText: {
    fontSize: 13,
    color: '#6B7280',
  },
  languageChipTextActive: {
    color: '#fff',
    fontWeight: '500',
  },
  extractButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    marginBottom: 16,
  },
  extractButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  extractButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  resultSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  confidenceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#10B981',
  },
  resultCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    minHeight: 100,
  },
  extractedText: {
    fontSize: 15,
    color: '#1F2937',
    lineHeight: 24,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    backgroundColor: '#EEF2FF',
    borderRadius: 10,
  },
  copyButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4F46E5',
  },
  tips: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
    paddingHorizontal: 16,
  },
  tipsText: {
    fontSize: 13,
    color: '#6B7280',
    flex: 1,
  },
});
