import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebBadge } from '@/components/web-badge';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { type Href, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
} from "adhan";
import * as Location from 'expo-location';
import { CloudSun, Compass, MapPin, Moon, RefreshCcw, Sun, SunMoon, Sunrise, Sunset } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const AnimatedThemedText = Animated.createAnimatedComponent(ThemedText);
const LOCATION_STORAGE_KEY = 'hanif.selectedLocation';
const SCRIPT_STORAGE_KEY = 'hanif.uzbekScript';

type UzbekScript = 'latin' | 'cyrillic';
const COPY = {
  latin: {
    chooseScriptTitle: 'Til yozuvini tanlang',
    chooseScriptHint: 'Ilova matnlari qaysi yozuvda ko‘rsatilsin?',
    latinOption: 'O‘zbekcha (lotin)',
    cyrillicOption: 'Ўзбекча (кирилл)',
    title: 'Namoz vaqtlari',
    nextPrayer: 'KEYINGI NAMOZ',
    next: 'Keyingi',
    chooseCity: 'Shahringizni tanlang',
    cityHint: 'Namoz vaqtlarini hisoblash uchun shahar nomini kiriting.',
    cityPlaceholder: 'Masalan, Urganch',
    searchCity: 'Shaharni qidirish',
    cityNotFound: 'Shahar topilmadi. Boshqa nom bilan urinib ko‘ring.',
    citySearchError: 'Shaharni qidirish uchun internetga ulaning.',
    enterCity: 'Shahar nomini kiriting.',
    permissionDenied: 'Joylashuv ruxsati berilmadi. Shahringizni kiriting.',
    locationFailed: 'Joylashuvni aniqlab bo‘lmadi. Shahringizni kiriting.',
    currentLocation: 'Joriy joylashuv',
    locationButton: 'Joylashuvni yangilash',
    locating: 'Joylashuv aniqlanmoqda…',
    saveFailed: 'Joylashuv saqlanmadi. Ilova qayta ochilganda yana tanlang.',
    noCityName: 'Shahar nomi topilmadi; koordinatalar ishlatilmoqda.',
    geocodingUnavailable: 'Shahar nomi aniqlanmadi; koordinatalar ishlatilmoqda.',
    gpsFailed: 'Joylashuvni aniqlab bo‘lmadi. GPS yoqilganini tekshiring.',
    locationAttribution: 'Joy nomlari: Open-Meteo · GeoNames',
    switchToOtherScript: 'Кириллча',
    prayers: {
      fajr: 'Bomdod', sunrise: 'Quyosh chiqishi', dhuhr: 'Peshin',
      asr: 'Asr', maghrib: 'Shom', isha: 'Xufton',
    },
  },
  cyrillic: {
    chooseScriptTitle: 'Ёзувни танланг',
    chooseScriptHint: 'Илова матнлари қайси ёзувда кўрсатилсин?',
    latinOption: 'O‘zbekcha (lotin)',
    cyrillicOption: 'Ўзбекча (кирилл)',
    title: 'Намоз вақтлари',
    nextPrayer: 'КЕЙИНГИ НАМОЗ',
    next: 'Кейинги',
    chooseCity: 'Шаҳрингизни танланг',
    cityHint: 'Намоз вақтларини ҳисоблаш учун шаҳар номини киритинг.',
    cityPlaceholder: 'Масалан, Урганч',
    searchCity: 'Шаҳарни қидириш',
    cityNotFound: 'Шаҳар топилмади. Бошқа ном билан уриниб кўринг.',
    citySearchError: 'Шаҳарни қидириш учун интернетга уланинг.',
    enterCity: 'Шаҳар номини киритинг.',
    permissionDenied: 'Жойлашувга рухсат берилмади. Шаҳрингизни киритинг.',
    locationFailed: 'Жойлашувни аниқлаб бўлмади. Шаҳрингизни киритинг.',
    currentLocation: 'Жорий жойлашув',
    locationButton: 'Жойлашувни янгилаш',
    locating: 'Жойлашув аниқланмоқда…',
    saveFailed: 'Жойлашув сақланмади. Иловани қайта очганда яна танланг.',
    noCityName: 'Шаҳар номи топилмади; координаталар ишлатилмоқда.',
    geocodingUnavailable: 'Шаҳар номи аниқланмади; координаталар ишлатилмоқда.',
    gpsFailed: 'Жойлашув аниқланмади. GPS ёқилганини текширинг.',
    locationAttribution: 'Жой номлари: Open-Meteo · GeoNames',
    switchToOtherScript: 'Lotincha',
    prayers: {
      fajr: 'Бомдод', sunrise: 'Қуёш чиқиши', dhuhr: 'Пешин',
      asr: 'Аср', maghrib: 'Шом', isha: 'Хуфтон',
    },
  },
} as const;

type AppLocation = {
  name: string;
  latitude: number;
  longitude: number;
};

type CitySearchResult = AppLocation & {
  country?: string;
  admin1?: string;
};

export function getPrayerTimes(
  latitude: number,
  longitude: number,
  date = new Date(),
) {
  const coordinates = new Coordinates(latitude, longitude);
  const params = CalculationMethod.Other();

  params.fajrAngle = 15.5;
  params.ishaAngle = 15.5;
  params.madhab = Madhab.Hanafi;
  params.adjustments.maghrib = 4;

  return new PrayerTimes(coordinates, date, params);
}

function formatTime(date: Date) {
  const parts = new Intl.DateTimeFormat("uz-UZ", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Tashkent",
  }).formatToParts(date);

  const hour = parts.find((part) => part.type === 'hour')?.value;
  const minute = parts.find((part) => part.type === 'minute')?.value;

  return `${Number(hour)}:${minute}`;
}

function toCyrillicUzbek(value: string) {
  if (/[А-Яа-яЁёЎўҚқҒғҲҳ]/.test(value)) return value;

  return value
    .replace(/O['’ʻʼ]/g, 'Ў').replace(/o['’ʻʼ]/g, 'ў')
    .replace(/G['’ʻʼ]/g, 'Ғ').replace(/g['’ʻʼ]/g, 'ғ')
    .replace(/Sh/g, 'Ш').replace(/SH/g, 'Ш').replace(/sh/g, 'ш')
    .replace(/Ch/g, 'Ч').replace(/CH/g, 'Ч').replace(/ch/g, 'ч')
    .replace(/Yo/g, 'Ё').replace(/YO/g, 'Ё').replace(/yo/g, 'ё')
    .replace(/Yu/g, 'Ю').replace(/YU/g, 'Ю').replace(/yu/g, 'ю')
    .replace(/Ya/g, 'Я').replace(/YA/g, 'Я').replace(/ya/g, 'я')
    .replace(/Ye/g, 'Е').replace(/YE/g, 'Е').replace(/ye/g, 'е')
    .replace(/A/g, 'А').replace(/a/g, 'а').replace(/B/g, 'Б').replace(/b/g, 'б')
    .replace(/D/g, 'Д').replace(/d/g, 'д').replace(/E/g, 'Е').replace(/e/g, 'е')
    .replace(/F/g, 'Ф').replace(/f/g, 'ф').replace(/G/g, 'Г').replace(/g/g, 'г')
    .replace(/H/g, 'Ҳ').replace(/h/g, 'ҳ').replace(/I/g, 'И').replace(/i/g, 'и')
    .replace(/J/g, 'Ж').replace(/j/g, 'ж').replace(/K/g, 'К').replace(/k/g, 'к')
    .replace(/L/g, 'Л').replace(/l/g, 'л').replace(/M/g, 'М').replace(/m/g, 'м')
    .replace(/N/g, 'Н').replace(/n/g, 'н').replace(/O/g, 'О').replace(/o/g, 'о')
    .replace(/P/g, 'П').replace(/p/g, 'п').replace(/Q/g, 'Қ').replace(/q/g, 'қ')
    .replace(/R/g, 'Р').replace(/r/g, 'р').replace(/S/g, 'С').replace(/s/g, 'с')
    .replace(/T/g, 'Т').replace(/t/g, 'т').replace(/U/g, 'У').replace(/u/g, 'у')
    .replace(/V/g, 'В').replace(/v/g, 'в').replace(/X/g, 'Х').replace(/x/g, 'х')
    .replace(/Y/g, 'Й').replace(/y/g, 'й').replace(/Z/g, 'З').replace(/z/g, 'з')
    .replace(/['’ʻʼ]/g, 'ъ');
}

function toLatinUzbek(value: string) {
  const letters: Record<string, string> = {
    'Ў': "Oʻ", 'ў': "oʻ", 'Ғ': "Gʻ", 'ғ': "gʻ", 'Қ': 'Q', 'қ': 'q',
    'Ҳ': 'H', 'ҳ': 'h', 'Ш': 'Sh', 'ш': 'sh', 'Ч': 'Ch', 'ч': 'ch',
    'Ё': 'Yo', 'ё': 'yo', 'Ю': 'Yu', 'ю': 'yu', 'Я': 'Ya', 'я': 'ya',
    'Ж': 'J', 'ж': 'j', 'Х': 'X', 'х': 'x', 'Ц': 'Ts', 'ц': 'ts',
    'Э': 'E', 'э': 'e', 'Й': 'Y', 'й': 'y', 'А': 'A', 'а': 'a',
    'Б': 'B', 'б': 'b', 'Д': 'D', 'д': 'd', 'Е': 'E', 'е': 'e',
    'Ф': 'F', 'ф': 'f', 'Г': 'G', 'г': 'g', 'И': 'I', 'и': 'i',
    'К': 'K', 'к': 'k', 'Л': 'L', 'л': 'l', 'М': 'M', 'м': 'm',
    'Н': 'N', 'н': 'n', 'О': 'O', 'о': 'o', 'П': 'P', 'п': 'p',
    'Р': 'R', 'р': 'r', 'С': 'S', 'с': 's', 'Т': 'T', 'т': 't',
    'У': 'U', 'у': 'u', 'В': 'V', 'в': 'v', 'З': 'Z', 'з': 'z',
    'Ъ': '', 'ъ': '', 'Ь': '', 'ь': '',
  };
  return Array.from(value, (letter) => letters[letter] ?? letter).join('');
}

function formatCityName(name: string, language: UzbekScript) {
  return language === 'cyrillic' ? toCyrillicUzbek(name) : toLatinUzbek(name);
}

function getUpcomingPrayer(latitude: number, longitude: number, now: Date) {
  const today = getPrayerTimes(latitude, longitude, now);
  const prayers = [
    { name: 'fajr' as const, time: today.fajr },
    { name: 'dhuhr' as const, time: today.dhuhr },
    { name: 'asr' as const, time: today.asr },
    { name: 'maghrib' as const, time: today.maghrib },
    { name: 'isha' as const, time: today.isha },
  ];

  const upcoming = prayers.find(({ time }) => time.getTime() > now.getTime());
  if (upcoming) return upcoming;

  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );
  const tomorrowTimes = getPrayerTimes(latitude, longitude, tomorrow);

  return { name: 'fajr' as const, time: tomorrowTimes.fajr };
}

function formatCountdown(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(remainingSeconds).padStart(2, '0'),
  };
}

function PrayerTimeRow({
  name,
  time,
  Icon,
  next = false,
  nextText = 'Keyingi',
}: {
  name: string;
  time: string;
  Icon: typeof Sunrise;
  next?: boolean;
  nextText?: string;
}) {
  return (
    <View style={[styles.prayerRow, next && styles.nextPrayerRow]}>
      <View style={[styles.prayerIcon, next && styles.nextPrayerIcon]}>
        <Icon size={24} color={next ? "#233917" : "#F2EFE6"}></Icon>
      </View>
      <View style={styles.prayerText}>
        <ThemedText style={styles.prayerName}>{name}</ThemedText>
        <ThemedText style={styles.prayerTime}>{time}</ThemedText>
      </View>
      {next && <ThemedText style={styles.nextLabel}>{nextText}</ThemedText>}
    </View >
  );
}

function PulsingColon() {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.5, {
        duration: 1000,
        easing: Easing.bezier(0.4, 0, 0.6, 1),
      }),
      -1,
      true,
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <AnimatedThemedText style={[styles.clockPart, animatedStyle]}>
      :
    </AnimatedThemedText>
  );
}

export default function HomeScreen() {
  const [now, setNow] = useState(() => new Date());
  const [language, setLanguage] = useState<UzbekScript | null>(null);
  const [isCheckingLanguage, setIsCheckingLanguage] = useState(true);
  const [location, setLocation] = useState<AppLocation | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [cityName, setCityName] = useState('');
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [isRefreshingLocation, setIsRefreshingLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const copy = language ? COPY[language] : COPY.latin;

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadLanguage() {
      try {
        const savedLanguage = await AsyncStorage.getItem(SCRIPT_STORAGE_KEY);
        if (savedLanguage === 'latin' || savedLanguage === 'cyrillic') {
          if (isMounted) setLanguage(savedLanguage);
        }
      } catch {
        // Use the first-launch script picker when storage cannot be read.
      } finally {
        if (isMounted) setIsCheckingLanguage(false);
      }
    }

    loadLanguage();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isCheckingLanguage || !language) return;
    const selectedLanguage = language;
    let isMounted = true;

    async function initializeLocation() {
      try {
        const savedLocation = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
        if (savedLocation) {
          const parsed = JSON.parse(savedLocation) as AppLocation;
          if (parsed.name && Number.isFinite(parsed.latitude) && Number.isFinite(parsed.longitude)) {
            if (isMounted) setLocation(parsed);
            return;
          }
        }

        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) {
          if (isMounted) setLocationMessage(COPY[selectedLanguage].permissionDenied);
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const { latitude, longitude } = position.coords;
        let name = 'Joriy joylashuv';

        try {
          const [address] = await Location.reverseGeocodeAsync({ latitude, longitude });
          name = address?.city || address?.district || address?.subregion || address?.region || name;
        } catch {
          // Coordinates still give valid prayer times if the city lookup is unavailable.
        }

        const detectedLocation = { name, latitude, longitude };
        if (isMounted) setLocation(detectedLocation);
        await AsyncStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(detectedLocation));
      } catch {
        if (isMounted) {
          setLocationMessage(COPY[selectedLanguage].locationFailed);
        }
      } finally {
        if (isMounted) setIsInitializing(false);
      }
    }

    initializeLocation();
    return () => {
      isMounted = false;
    };
  }, [isCheckingLanguage, language]);

  async function chooseLanguage(nextLanguage: UzbekScript) {
    setLanguage(nextLanguage);
    try {
      await AsyncStorage.setItem(SCRIPT_STORAGE_KEY, nextLanguage);
    } catch {
      // Keep the selection for this session even if it cannot be persisted.
    }
  }

  async function saveLocation(nextLocation: AppLocation) {
    setLocation(nextLocation);
    setLocationMessage(null);
    setCityResults([]);
    try {
      await AsyncStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(nextLocation));
    } catch {
      setLocationMessage(copy.saveFailed);
    }
  }

  async function searchCity() {
    const enteredName = cityName.trim();
    const query = language === 'cyrillic' ? toLatinUzbek(enteredName) : enteredName;
    if (query.length < 2) {
      setLocationMessage(COPY[language ?? 'latin'].enterCity);
      return;
    }

    setIsSearchingCity(true);
    setLocationMessage(null);
    setCityResults([]);
    try {
      const params = new URLSearchParams({
        name: query,
        count: '5',
        language: 'uz',
        format: 'json',
        countryCode: 'UZ',
      });
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
      if (!response.ok) throw new Error('Geocoding request failed');

      const data = await response.json() as { results?: CitySearchResult[] };
      if (!data.results?.length) {
        setLocationMessage(COPY[language ?? 'latin'].cityNotFound);
      } else {
        setCityResults(data.results);
      }
    } catch {
      setLocationMessage(COPY[language ?? 'latin'].citySearchError);
    } finally {
      setIsSearchingCity(false);
    }
  }

  async function refreshLocation() {
    setIsRefreshingLocation(true);
    setLocationMessage(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationMessage(COPY[language ?? 'latin'].permissionDenied);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;

      // Use the new coordinates immediately, even if reverse geocoding fails.
      let nextLocation: AppLocation = { name: COPY[language ?? 'latin'].currentLocation, latitude, longitude };

      try {
        const [address] = await Location.reverseGeocodeAsync({ latitude, longitude });
        const cityName = address?.city || address?.district || address?.subregion || address?.region;

        if (cityName) {
          nextLocation = { name: cityName, latitude, longitude };
        } else {
          setLocationMessage(copy.noCityName);
        }
      } catch {
        setLocationMessage(copy.geocodingUnavailable);
      }
      await saveLocation(nextLocation);
    } catch {
      setLocationMessage(copy.gpsFailed);
    } finally {
      setIsRefreshingLocation(false);
    }
  }

  if (isCheckingLanguage) {
    return (
      <ThemedView style={[styles.container, styles.centeredScreen]}>
        <ActivityIndicator size="large" color="#E3B72B" />
      </ThemedView>
    );
  }

  if (!language) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={[styles.safeArea, styles.setupScreen]}>
          <Pressable onPress={() => chooseLanguage('latin')} style={styles.searchButton}>
            <ThemedText style={styles.searchButtonText}>{COPY.latin.latinOption}</ThemedText>
          </Pressable>
          <Pressable onPress={() => chooseLanguage('cyrillic')} style={styles.searchButton}>
            <ThemedText style={styles.searchButtonText}>{COPY.cyrillic.cyrillicOption}</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (isInitializing) {
    return (
      <ThemedView style={[styles.container, styles.centeredScreen]}>
        <ActivityIndicator size="large" color="#E3B72B" />
        <ThemedText style={styles.setupHint}>{copy.locating}</ThemedText>
      </ThemedView>
    );
  }

  if (!location) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={[styles.safeArea, styles.setupScreen]}>
          <ThemedText style={styles.setupTitle}>{copy.chooseCity}</ThemedText>
          <ThemedText style={styles.setupHint}>
            {copy.cityHint}
          </ThemedText>
          {locationMessage && <ThemedText style={styles.locationMessage}>{locationMessage}</ThemedText>}
          <TextInput
            value={cityName}
            onChangeText={setCityName}
            placeholder={copy.cityPlaceholder}
            placeholderTextColor="#A39E8C"
            returnKeyType="search"
            onSubmitEditing={searchCity}
            style={styles.cityInput}
          />
          <Pressable
            onPress={searchCity}
            disabled={isSearchingCity}
            style={styles.searchButton}
          >
            {isSearchingCity
              ? <ActivityIndicator color="#233917" />
              : <ThemedText style={styles.searchButtonText}>{copy.searchCity}</ThemedText>}
          </Pressable>
          {cityResults.map((city) => (
            <Pressable
              key={`${city.name}-${city.latitude}-${city.longitude}`}
              onPress={() => saveLocation(city)}
              style={styles.cityResult}
            >
              <ThemedText style={styles.district}>{language === 'cyrillic' ? toCyrillicUzbek(city.name) : city.name}</ThemedText>
              <ThemedText style={styles.resultDetail}>{formatCityName([city.admin1, city.country].filter(Boolean).join(', '), language)}</ThemedText>
            </Pressable>
          ))}
          <ThemedText style={styles.attribution}>{copy.locationAttribution}</ThemedText>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const times = getPrayerTimes(location.latitude, location.longitude, now);
  const nextPrayer = getUpcomingPrayer(location.latitude, location.longitude, now);
  const countdownSeconds = Math.max(
    0,
    Math.ceil((nextPrayer.time.getTime() - now.getTime()) / 1000),
  );
  const countdown = formatCountdown(countdownSeconds);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* <ThemedView style={styles.heroSection}>
          <AnimatedIcon />
          <ThemedText type="title" style={styles.title}>
            Welcome to&nbsp;Expo
          </ThemedText>
        </ThemedView> */}
          <View style={styles.headingRow}>
            <View style={styles.headingText}>
              <ThemedText
                style={styles.screenTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {copy.title}
              </ThemedText>
              <View style={styles.location}>
                <MapPin size={16} color={"#A39E8C"}></MapPin>
                <ThemedText style={styles.district}>
                  {formatCityName(location.name, language)}
                </ThemedText>
                <Pressable
                  onPress={refreshLocation}
                  disabled={isRefreshingLocation}
                  accessibilityRole="button"
                  accessibilityLabel={copy.locationButton}
                  hitSlop={10}
                >
                  {isRefreshingLocation
                    ? <ActivityIndicator size="small" color="#A39E8C" />
                    : <RefreshCcw size={16} color="#A39E8C" />}
                </Pressable>
              </View>
              {locationMessage && (
                <ThemedText style={styles.locationMessage}>{locationMessage}</ThemedText>
              )}
            </View>
          </View>
          <View style={styles.timer}>
            <ThemedText style={{ fontSize: 14, lineHeight: 20, fontWeight: 400, color: "#A39E8C" }}>
              {copy.nextPrayer}
            </ThemedText>
            <ThemedText style={{ fontSize: 36, lineHeight: 40, fontWeight: 700, color: "#E3B72B" }}>
              {copy.prayers[nextPrayer.name]}
            </ThemedText>
            <View style={styles.clock}>
              <ThemedText style={styles.clockPart}>{countdown.hours}</ThemedText>
              <PulsingColon></PulsingColon>
              <ThemedText style={styles.clockPart}>{countdown.minutes}</ThemedText>
              <PulsingColon></PulsingColon>
              <ThemedText style={styles.clockPart}>{countdown.seconds}</ThemedText>
            </View>
            <ThemedText style={{ fontSize: 18, lineHeight: 28, fontWeight: 400, color: "#A39E8C" }}>
              {formatTime(nextPrayer.time)} {language === 'latin' ? 'da' : 'да'}
            </ThemedText>
          </View>
          <View style={{ alignSelf: "stretch", alignItems: "center", gap: Spacing.three }}>
            <PrayerTimeRow name={copy.prayers.fajr} time={formatTime(times.fajr)} Icon={SunMoon} next={nextPrayer.name === 'fajr'} nextText={copy.next} />
            <PrayerTimeRow name={copy.prayers.sunrise} time={formatTime(times.sunrise)} Icon={Sunrise} />
            <PrayerTimeRow name={copy.prayers.dhuhr} time={formatTime(times.dhuhr)} Icon={Sun} next={nextPrayer.name === 'dhuhr'} nextText={copy.next} />
            <PrayerTimeRow name={copy.prayers.asr} time={formatTime(times.asr)} Icon={CloudSun} next={nextPrayer.name === 'asr'} nextText={copy.next} />
            <PrayerTimeRow name={copy.prayers.maghrib} time={formatTime(times.maghrib)} Icon={Sunset} next={nextPrayer.name === 'maghrib'} nextText={copy.next} />
            <PrayerTimeRow name={copy.prayers.isha} time={formatTime(times.isha)} Icon={Moon} next={nextPrayer.name === 'isha'} nextText={copy.next} />
          </View>
          {Platform.OS === 'web' && <WebBadge />}
        </ScrollView>
      </SafeAreaView>
      <Pressable
        onPress={() => router.push('/qibla' as Href)}
        accessibilityRole="button"
        accessibilityLabel={language === 'latin' ? 'Qibla yo‘nalishi' : 'Қибла йўналиши'}
        style={[
          styles.qiblaButton,
          {
            left: Math.max(insets.left, Spacing.four),
            bottom: Math.max(insets.bottom, Spacing.four),
          },
        ]}
        hitSlop={8}
      >
        <Compass size={24} color="#233917" strokeWidth={2.2} />
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    flexDirection: 'row',
    backgroundColor: "#0D2B14"
  },
  centeredScreen: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  setupScreen: {
    justifyContent: 'center',
    gap: Spacing.three,
  },
  setupTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700',
    color: '#F2EFE6',
  },
  setupHint: {
    fontSize: 16,
    lineHeight: 24,
    color: '#A39E8C',
  },
  cityInput: {
    borderWidth: 1,
    borderColor: '#536A58',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#F2EFE6',
    fontSize: 16,
  },
  searchButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E3B72B',
    paddingHorizontal: 16,
  },
  searchButtonText: {
    color: '#233917',
    fontWeight: '700',
  },
  cityResult: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#304735',
  },
  resultDetail: {
    marginTop: 2,
    fontSize: 13,
    color: '#A39E8C',
  },
  attribution: {
    marginTop: Spacing.two,
    fontSize: 12,
    color: '#A39E8C',
  },
  headingRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headingText: {
    flex: 1,
    alignItems: 'flex-start',
  },
  screenTitle: {
    fontSize: 36,
    lineHeight: 48,
    fontWeight: '700',
    color: '#F2EFE6',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: Spacing.four,
    paddingBottom: 88,
    alignItems: 'center',
    gap: Spacing.four,
  },
  qiblaButton: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E3B72B',
    elevation: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  title: {
    textAlign: 'center',
  },


  prayerRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#45634A1A',
    borderColor: '#304735'
  },

  nextPrayerRow: {
    backgroundColor: "#E3B72B1A",
    borderColor: "#E3B72B"
  },

  prayerIcon: {
    justifyContent: "center",
    alignItems: "center",
    width: 48,
    height: 48,
    borderRadius: 9999,
    backgroundColor: "#2D4A36"
  },

  nextPrayerIcon: {
    backgroundColor: "#E3B72B"
  },

  nextLabel: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 9999,
    backgroundColor: "#E3B72B",
    color: "#233917"
  },

  prayerText: {
    flex: 1
  },

  prayerName: {
    fontSize: 16,
    fontWeight: "500"
  },

  prayerTime: {
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 28
  },

  timer: {
    flexDirection: "column",
    alignItems: "center",
    alignSelf: "stretch",
    padding: 24,
    gap: 2,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: "#E3B72B1A",
    borderColor: '#304735'
  },

  clock: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 4,
  },

  clockPart: {
    fontSize: 56,
    lineHeight: 64,
    fontWeight: 700,
  },

  location: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },

  district: {
    fontSize: 18,
    fontWeight: 400,
    lineHeight: 24,
    color: "#A39E8C"
  },
  locationMessage: {
    marginTop: 4,
    fontSize: 12,
    color: '#A39E8C',
  },
});


