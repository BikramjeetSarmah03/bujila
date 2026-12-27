import { mobileFetch, signInEmail, signUpEmail } from "@/utils/api-client";
import {
  BRAND,
  SUPPORTED_BOARDS,
  SUPPORTED_LANGUAGES,
  THEME,
} from "@bujila/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface LearnerMeResponse {
  user: { id: string; email: string; name: string };
  profile: { id: string; displayName: string } | null;
  parentalConsent: { id: string; status: string } | null;
}

export default function OnboardingGateScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Parental consent & profile fields
  const [parentName, setParentName] = useState("");
  const [parentContact, setParentContact] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [language, setLanguage] = useState("en-IN");
  const [board, setBoard] = useState("CBSE");
  const [classGrade, setClassGrade] = useState(7);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(10);
  const [onboardingError, setOnboardingError] = useState("");

  const meQuery = useQuery({
    queryKey: ["learner-me"],
    queryFn: () => mobileFetch<LearnerMeResponse>("/api/learner/me"),
    retry: false,
  });

  useEffect(() => {
    if (meQuery.data?.profile && meQuery.data?.parentalConsent) {
      router.replace("/(protected)/(tabs)/home");
    }
  }, [meQuery.data, router]);

  const authMutation = useMutation({
    mutationFn: async () => {
      if (!email.trim() || !password) {
        throw new Error("Please enter your email and password.");
      }
      if (mode === "signin") {
        return signInEmail(email.trim(), password);
      }
      if (!name.trim()) {
        throw new Error("Please enter your full name.");
      }
      return signUpEmail(name.trim(), email.trim(), password);
    },
    onSuccess: () => {
      setErrorMsg("");
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    },
  });

  const onboardingMutation = useMutation({
    mutationFn: async () => {
      if (!parentName.trim() || !parentContact.trim() || !displayName.trim()) {
        throw new Error(
          "Please fill in Parent Name, Parent Email/Phone, and Learner Nickname.",
        );
      }
      await mobileFetch("/api/learner/parental-consent", {
        method: "POST",
        body: JSON.stringify({
          parentName: parentName.trim(),
          parentContact: parentContact.trim(),
          verificationMethod: "signed_checkbox",
          acceptedDpdpNotice: true,
        }),
      });
      await mobileFetch("/api/learner/onboarding", {
        method: "POST",
        body: JSON.stringify({
          displayName: displayName.trim(),
          classGrade,
          board,
          preferredLanguage: language,
          dailyGoalMinutes,
        }),
      });
    },
    onSuccess: () => {
      setOnboardingError("");
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
      router.replace("/(protected)/(tabs)/home");
    },
    onError: (err) => {
      setOnboardingError(
        err instanceof Error ? err.message : "Could not save onboarding",
      );
    },
  });

  if (meQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  // Logged in, needs parental consent + profile
  if (
    meQuery.data?.user &&
    (!meQuery.data.profile || !meQuery.data.parentalConsent)
  ) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.badge}>DPDP Safety & Setup</Text>
        <Text style={styles.title}>Parent Consent & Learner Profile</Text>
        <Text style={styles.subtitle}>
          Before we begin, a parent or guardian confirms consent for{" "}
          {BRAND.appName}.
        </Text>

        {onboardingError ? (
          <Text style={styles.error}>{onboardingError}</Text>
        ) : null}

        <Text style={styles.label}>Parent / Guardian Name</Text>
        <TextInput
          style={styles.input}
          value={parentName}
          onChangeText={setParentName}
          placeholder="e.g., Meera Sharma"
        />

        <Text style={styles.label}>Parent Email or Phone</Text>
        <TextInput
          style={styles.input}
          value={parentContact}
          onChangeText={setParentContact}
          placeholder="meera@example.com"
        />

        <Text style={styles.label}>Learner Nickname</Text>
        <TextInput
          style={styles.input}
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Your nickname"
        />

        <Text style={styles.label}>Daily Study Goal</Text>
        <View style={styles.chipRow}>
          {[5, 10, 15, 20].map((mins) => (
            <TouchableOpacity
              key={mins}
              onPress={() => setDailyGoalMinutes(mins)}
              style={[
                styles.chip,
                dailyGoalMinutes === mins && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  dailyGoalMinutes === mins && styles.chipTextActive,
                ]}
              >
                {mins} min/day
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Preferred Language</Text>
        <View style={styles.chipRow}>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang.code}
              onPress={() => setLanguage(lang.code)}
              style={[styles.chip, language === lang.code && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  language === lang.code && styles.chipTextActive,
                ]}
              >
                {lang.nativeLabel}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Class & Board</Text>
        <View style={styles.chipRow}>
          {[6, 7, 8].map((g) => (
            <TouchableOpacity
              key={g}
              onPress={() => setClassGrade(g)}
              style={[styles.chip, classGrade === g && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  classGrade === g && styles.chipTextActive,
                ]}
              >
                Class {g}
              </Text>
            </TouchableOpacity>
          ))}
          {SUPPORTED_BOARDS.slice(0, 2).map((b) => (
            <TouchableOpacity
              key={b}
              onPress={() => setBoard(b)}
              style={[styles.chip, board === b && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, board === b && styles.chipTextActive]}
              >
                {b}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => onboardingMutation.mutate()}
          disabled={onboardingMutation.isPending}
        >
          <Text style={styles.primaryBtnText}>
            {onboardingMutation.isPending
              ? "Saving..."
              : "Confirm & Start Learning"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image
        source={require("@bujila/assets/brand/bujila-wordmark.png")}
        style={styles.wordmark}
        resizeMode="contain"
      />
      <Text style={styles.title}>{BRAND.tagline}</Text>
      <Text style={styles.subtitle}>
        Sign in to learn with Bujila on a live whiteboard and teach Pip back!
      </Text>

      {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

      {mode === "signup" && (
        <>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Aarav"
          />
        </>
      )}

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="Enter password"
        secureTextEntry
      />

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={() => authMutation.mutate()}
        disabled={authMutation.isPending}
      >
        <Text style={styles.primaryBtnText}>
          {authMutation.isPending
            ? "Please wait..."
            : mode === "signin"
              ? "Sign In"
              : "Create Account"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setMode(mode === "signin" ? "signup" : "signin")}
        style={styles.switchBtn}
      >
        <Text style={styles.switchText}>
          {mode === "signin"
            ? "New learner? Create account"
            : "Already have an account? Sign in"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: THEME.outerBg,
  },
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
    backgroundColor: THEME.outerBg,
  },
  wordmark: { width: 200, height: 84, marginBottom: 12 },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: THEME.card,
    color: THEME.primary,
    fontWeight: "800",
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  title: { fontSize: 28, fontWeight: "800", color: THEME.text },
  subtitle: {
    fontSize: 14,
    fontWeight: "600",
    color: THEME.muted,
    marginTop: 6,
    marginBottom: 20,
  },
  error: {
    backgroundColor: THEME.dangerBg,
    color: THEME.danger,
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
    fontSize: 13,
    fontWeight: "700",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: THEME.text,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: THEME.bg,
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: "600",
    color: THEME.text,
    marginBottom: 6,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.bg,
  },
  chipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primaryEdge,
  },
  chipText: { fontSize: 13, fontWeight: "700", color: THEME.text },
  chipTextActive: { color: THEME.primaryText },
  primaryBtn: {
    backgroundColor: THEME.primary,
    borderBottomWidth: 6,
    borderBottomColor: THEME.primaryEdge,
    paddingVertical: 14,
    borderRadius: 20,
    alignItems: "center",
    marginTop: 14,
  },
  primaryBtnText: { color: THEME.primaryText, fontWeight: "800", fontSize: 15 },
  switchBtn: { marginTop: 16, alignItems: "center" },
  switchText: { color: THEME.primary, fontWeight: "700", fontSize: 14 },
});
