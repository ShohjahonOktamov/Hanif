import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { ArrowLeft, Navigation2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LOCATION_STORAGE_KEY = 'hanif.selectedLocation';
const SCRIPT_STORAGE_KEY = 'hanif.uzbekScript';
const KAABA_LATITUDE = 21.4225;
const KAABA_LONGITUDE = 39.8262;

type UzbekScript = 'latin' | 'cyrillic';
type AppLocation = { name: string; latitude: number; longitude: number };

const COPY = {
  latin: {
    title: 'Qibla',
    direction: 'Qibla yo‘nalishi',
    fromNorth: 'Haqiqiy shimoldan',
    loading: 'Joylashuv aniqlanmoqda…',
    locationError: 'Joylashuv topilmadi. Asosiy sahifada joylashuvni tanlang.',
    compassError: 'Kompas ma’lumotini olib bo‘lmadi.',
    unsupported: 'Kompas bu qurilmada ishlamaydi.',
    calibrate: 'Kompasni kalibrlash uchun telefonni sakkiz shaklida harakatlantiring.',
    north: 'SH', east: 'SHQ', south: 'J', west: 'G',
  },
  cyrillic: {
    title: 'Қибла',
    direction: 'Қибла йўналиши',
    fromNorth: 'Ҳақиқий шимолдан',
    loading: 'Жойлашув аниқланмоқда…',
    locationError: 'Жойлашув топилмади. Асосий саҳифада жойлашувни танланг.',
    compassError: 'Компас маълумотини олиб бўлмади.',
    unsupported: 'Компас бу қурилмада ишламайди.',
    calibrate: 'Компасни созлаш учун телефонни саккиз шаклида ҳаракатлантиринг.',
    north: 'Ш', east: 'ШҚ', south: 'Ж', west: 'Ғ',
  },
} as const;

function normalizeDegrees(degrees: number) {
  return ((degrees % 360) + 360) % 360;
}

export function getQiblaBearing(latitude: number, longitude: number) {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeRadians = toRadians(latitude);
  const kaabaLatitudeRadians = toRadians(KAABA_LATITUDE);
  const longitudeDifference = toRadians(KAABA_LONGITUDE - longitude);

  const y = Math.sin(longitudeDifference);
  const x =
    Math.cos(latitudeRadians) * Math.tan(kaabaLatitudeRadians) -
    Math.sin(latitudeRadians) * Math.cos(longitudeDifference);

  return normalizeDegrees((Math.atan2(y, x) * 180) / Math.PI);
}

function isAppLocation(value: unknown): value is AppLocation {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<AppLocation>;
  return (
    typeof candidate.name === 'string' &&
    Number.isFinite(candidate.latitude) &&
    Number.isFinite(candidate.longitude)
  );
}

export default function QiblaScreen() {
  const router = useRouter();
  const [language, setLanguage] = useState<UzbekScript>('latin');
  const [location, setLocation] = useState<AppLocation | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [headingAccuracy, setHeadingAccuracy] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [locationError, setLocationError] = useState(false);
  const [compassError, setCompassError] = useState(false);
  const copy = COPY[language];

  useEffect(() => {
    let isActive = true;

    async function loadLocation() {
      let selectedLanguage: UzbekScript = 'latin';
      try {
        const [savedLanguage, savedLocation] = await Promise.all([
          AsyncStorage.getItem(SCRIPT_STORAGE_KEY),
          AsyncStorage.getItem(LOCATION_STORAGE_KEY),
        ]);

        if (savedLanguage === 'latin' || savedLanguage === 'cyrillic') {
          selectedLanguage = savedLanguage;
          if (isActive) setLanguage(savedLanguage);
        }

        if (savedLocation) {
          const parsed: unknown = JSON.parse(savedLocation);
          if (isAppLocation(parsed)) {
            if (isActive) setLocation(parsed);
            return;
          }
        }

        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) {
          if (isActive) setLocationError(true);
          return;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (isActive) {
          setLocation({
            name: COPY[selectedLanguage].title,
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          });
        }
      } catch {
        if (isActive) setLocationError(true);
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    loadLocation();
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!location || Platform.OS === 'web') return;
    let isActive = true;
    let subscription: Location.LocationSubscription | null = null;

    Location.watchHeadingAsync(
      (reading) => {
        const north = reading.trueHeading >= 0 ? reading.trueHeading : reading.magHeading;
        if (Number.isFinite(north) && isActive) setHeading(normalizeDegrees(north));
        if (isActive) setHeadingAccuracy(reading.accuracy);
      },
      () => {
        if (isActive) setCompassError(true);
      },
    )
      .then((nextSubscription) => {
        if (isActive) subscription = nextSubscription;
        else nextSubscription.remove();
      })
      .catch(() => {
        if (isActive) setCompassError(true);
      });

    return () => {
      isActive = false;
      subscription?.remove();
    };
  }, [location]);

  const bearing = location ? getQiblaBearing(location.latitude, location.longitude) : null;
  const relativeBearing = bearing !== null && heading !== null
    ? normalizeDegrees(bearing - heading)
    : null;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={language === 'latin' ? 'Orqaga' : 'Орқага'}
            hitSlop={10}
            style={styles.backButton}
          >
            <ArrowLeft size={23} color="#F2EFE6" />
          </Pressable>
          <ThemedText style={styles.title}>{copy.title}</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        {isLoading ? (
          <View style={styles.messageArea}>
            <ActivityIndicator size="large" color="#E3B72B" />
            <ThemedText style={styles.hint}>{copy.loading}</ThemedText>
          </View>
        ) : locationError || bearing === null ? (
          <View style={styles.messageArea}>
            <ThemedText style={styles.hint}>{copy.locationError}</ThemedText>
          </View>
        ) : (
          <View style={styles.content}>
            <ThemedText style={styles.directionLabel}>{copy.direction}</ThemedText>
            <ThemedText style={styles.degrees}>{Math.round(bearing)}°</ThemedText>
            <ThemedText style={styles.hint}>{copy.fromNorth}</ThemedText>

            <View style={styles.compass}>
              <View
                style={[
                  styles.compassRose,
                  { transform: [{ rotate: `${heading === null ? 0 : -heading}deg` }] },
                ]}
              >
                <ThemedText style={[styles.cardinal, styles.north]}>{copy.north}</ThemedText>
                <ThemedText style={[styles.cardinal, styles.east]}>{copy.east}</ThemedText>
                <ThemedText style={[styles.cardinal, styles.south]}>{copy.south}</ThemedText>
                <ThemedText style={[styles.cardinal, styles.west]}>{copy.west}</ThemedText>
                <View style={styles.tickTop} />
              </View>

              {relativeBearing !== null && (
                <View style={[styles.needleLayer, { transform: [{ rotate: `${relativeBearing}deg` }] }]}>
                  <Navigation2 size={38} color="#E3B72B" fill="#E3B72B" style={styles.needle} />
                </View>
              )}
              <View style={styles.centerDot} />
            </View>

            {Platform.OS === 'web' ? (
              <ThemedText style={styles.hint}>{copy.unsupported}</ThemedText>
            ) : compassError ? (
              <ThemedText style={styles.hint}>{copy.compassError}</ThemedText>
            ) : heading === null || (headingAccuracy !== null && headingAccuracy === 0) ? (
              <ThemedText style={styles.hint}>{copy.calibrate}</ThemedText>
            ) : null}
          </View>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D2B14',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    paddingHorizontal: 24,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: '#45634A',
  },
  title: {
    color: '#F2EFE6',
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 32,
  },
  directionLabel: {
    color: '#A39E8C',
    fontSize: 16,
  },
  degrees: {
    marginTop: 4,
    color: '#E3B72B',
    fontSize: 52,
    lineHeight: 60,
    fontWeight: '700',
  },
  hint: {
    maxWidth: 300,
    textAlign: 'center',
    color: '#A39E8C',
    fontSize: 14,
    lineHeight: 21,
  },
  compass: {
    width: 260,
    height: 260,
    marginVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 130,
    borderWidth: 2,
    borderColor: '#536A58',
    backgroundColor: '#183D20',
  },
  compassRose: {
    ...StyleSheet.absoluteFill,
    borderRadius: 130,
  },
  cardinal: {
    position: 'absolute',
    color: '#F2EFE6',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  north: {
    top: 17,
    alignSelf: 'center',
    color: '#E3B72B',
  },
  east: {
    right: 18,
    top: '50%',
    marginTop: -9,
  },
  south: {
    bottom: 17,
    alignSelf: 'center',
  },
  west: {
    left: 18,
    top: '50%',
    marginTop: -9,
  },
  tickTop: {
    position: 'absolute',
    top: 43,
    alignSelf: 'center',
    width: 2,
    height: 14,
    borderRadius: 1,
    backgroundColor: '#E3B72B',
  },
  needleLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
  },
  needle: {
    position: 'absolute',
    top: 57,
  },
  centerDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F2EFE6',
    borderWidth: 2,
    borderColor: '#0D2B14',
  },
  messageArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
});
