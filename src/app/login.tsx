import { useRef, useState } from 'react';
import { Redirect, router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, shadow } from '@/constants/app-theme';
import { useSession } from '@/context/session-context';

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordInput = useRef<TextInputInstance>(null);
  const { session, signIn } = useSession();

  if (session) return <Redirect href="/" />;

  const submit = async () => {
    if (!phone.trim() || password.length < 8) {
      setError('أدخل رقم الهاتف وكلمة المرور');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await signIn({ phone: phone.trim(), password });
      router.replace('/' as Href);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'تعذر تسجيل الدخول');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.body}>
            <Image
              accessibilityLabel="شعار RASED"
              contentFit="contain"
              source={require('../../assets/images/rased-logo.png')}
              style={styles.logo}
            />
            <Text style={styles.title}>مرحبًا بك في RASED</Text>
            <Text style={styles.subtitle}>تابع رحلات أبنائك لحظة بلحظة</Text>

            <View style={styles.form}>
              <Text style={styles.label}>رقم الهاتف</Text>
              <TextInput
                autoComplete="tel"
                keyboardType="phone-pad"
                onChangeText={setPhone}
                onSubmitEditing={() => passwordInput.current?.focus()}
                placeholder="+968"
                returnKeyType="next"
                style={styles.input}
                textAlign="right"
                value={phone}
              />

              <Text style={styles.label}>كلمة المرور</Text>
              <View style={styles.passwordField}>
                <TextInput
                  autoComplete="current-password"
                  onChangeText={setPassword}
                  onSubmitEditing={() => void submit()}
                  placeholder="••••••••"
                  ref={passwordInput}
                  returnKeyType="done"
                  secureTextEntry={!passwordVisible}
                  style={[styles.input, styles.passwordInput]}
                  textAlign="right"
                  value={password}
                />
                <Pressable
                  accessibilityLabel={passwordVisible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => setPasswordVisible((visible) => !visible)}
                  style={({ pressed }) => [styles.eyeButton, pressed && styles.eyeButtonPressed]}
                >
                  <SymbolView
                    name={{
                      android: passwordVisible ? 'visibility_off' : 'visibility',
                      ios: passwordVisible ? 'eye.slash.fill' : 'eye.fill',
                      web: passwordVisible ? 'visibility_off' : 'visibility',
                    }}
                    size={22}
                    tintColor={colors.muted}
                  />
                </Pressable>
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable
                disabled={submitting}
                onPress={() => void submit()}
                style={[styles.button, submitting && styles.disabled]}
              >
                {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonText}>تسجيل الدخول</Text>}
              </Pressable>
              <Text style={styles.mock}>اتصال آمن بخادم RASED</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  body: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  logo: { width: 116, height: 116, borderRadius: 32, alignSelf: 'center', ...shadow },
  title: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center', marginTop: 22 },
  subtitle: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 7 },
  form: { marginTop: 30, gap: 9 },
  label: { color: colors.text, fontSize: 14, fontWeight: '800', textAlign: 'right', marginTop: 5 },
  input: {
    height: 53,
    borderRadius: 17,
    paddingHorizontal: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 16,
  },
  passwordField: { position: 'relative' },
  passwordInput: { paddingLeft: 55 },
  eyeButton: {
    position: 'absolute',
    left: 6,
    top: 5,
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeButtonPressed: { backgroundColor: colors.primaryFaint },
  error: { color: colors.danger, fontSize: 13, textAlign: 'right' },
  button: {
    minHeight: 51,
    backgroundColor: colors.primary,
    borderRadius: 17,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  disabled: { opacity: 0.65 },
  buttonText: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  mock: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 6 },
});
