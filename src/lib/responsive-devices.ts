/**
 * The devices a `.responsive` board can show a site on: phones, tablets,
 * computers and a few specials, each with the size of its page area in CSS
 * pixels (what a media query sees, not the panel's physical pixels).
 *
 * Sizes were read from the device index of webmobilefirst.com in December
 * 2026. iPhone 12 mini, 14 Pro / Pro Max, 16 Pro, 17 Pro and 18 Pro follow
 * Apple's point sizes instead, and Pixel 6 Pro follows its default density,
 * where that index differed or had no entry.
 */

export type DeviceOs =
  | "Android"
  | "iOS"
  | "iPadOS"
  | "watchOS"
  | "macOS"
  | "Windows"
  | "ChromeOS"
  | "Other";

/**
 * What the body around the page looks like. The first three are phones with
 * a different camera cut-out; `classic` has a home button.
 */
export type DeviceForm =
  | "notch"
  | "island"
  | "hole"
  | "classic"
  | "fold"
  | "tablet"
  | "classic-tablet"
  | "laptop"
  | "monitor"
  | "tv"
  | "watch"
  | "kiosk"
  | "handheld"
  | "panel"
  | "bare";

export type DeviceGroup =
  "android" | "apple" | "tablet" | "computer" | "special" | "custom";

export type Device = {
  id: string;
  name: string;
  /** Tells two sizes of one device apart: "Folded", "Unfolded". */
  note?: string;
  brand: string;
  os: DeviceOs;
  /** Release year; missing when the device has no single one. */
  year?: number;
  /** Page area in CSS px, held the way the device is normally used. */
  width: number;
  height: number;
  form: DeviceForm;
  group: DeviceGroup;
};

/** A size the user made. Its id starts with `custom-`. */
export type CustomDevice = {
  id: string;
  name: string;
  width: number;
  height: number;
};

/** Devices released this year or later wear a "New" badge. */
export const NEW_FROM_YEAR = 2026;

type Row = [
  id: string,
  name: string,
  width: number,
  height: number,
  year: number | undefined,
  form: DeviceForm,
  brand: string,
  os?: DeviceOs,
  note?: string,
];

const rows = (group: DeviceGroup, os: DeviceOs, list: Row[]): Device[] =>
  list.map(([id, name, width, height, year, form, brand, ownOs, note]) => ({
    id,
    name,
    width,
    height,
    form,
    brand,
    group,
    os: ownOs ?? os,
    ...(year ? { year } : {}),
    ...(note ? { note } : {}),
  }));

const ANDROID = rows("android", "Android", [
  ["galaxy-s20", "Galaxy S20", 360, 800, 2020, "hole", "Samsung"],
  ["mi-11i", "Xiaomi Mi 11i", 360, 800, 2021, "hole", "Xiaomi"],
  ["p30-pro", "Huawei P30 Pro", 360, 780, 2019, "notch", "Huawei"],
  ["pixel-5", "Pixel 5", 393, 851, 2020, "hole", "Google"],
  ["nord-2", "OnePlus Nord 2", 412, 915, 2021, "hole", "OnePlus"],
  ["z-flip3", "Galaxy Z Flip3", 360, 880, 2021, "hole", "Samsung"],
  ["find-x3-pro", "OPPO Find X3 Pro", 360, 804, 2021, "hole", "OPPO"],
  ["galaxy-a12", "Galaxy A12", 360, 800, 2020, "notch", "Samsung"],
  ["galaxy-s21-ultra", "Galaxy S21 Ultra", 360, 800, 2021, "hole", "Samsung"],
  ["pixel-6-pro", "Pixel 6 Pro", 412, 892, 2021, "hole", "Google"],
  ["xiaomi-12", "Xiaomi 12", 360, 800, 2022, "hole", "Xiaomi"],
  ["note20-ultra", "Galaxy Note20 Ultra", 412, 883, 2020, "hole", "Samsung"],
  ["galaxy-s22", "Galaxy S22", 360, 780, 2022, "hole", "Samsung"],
  ["galaxy-s22-plus", "Galaxy S22+", 360, 780, 2022, "hole", "Samsung"],
  ["galaxy-s22-ultra", "Galaxy S22 Ultra", 360, 772, 2022, "hole", "Samsung"],
  ["pixel-8", "Pixel 8", 412, 915, 2023, "hole", "Google"],
  [
    "fold2-open",
    "Galaxy Fold2",
    884,
    1104,
    2020,
    "fold",
    "Samsung",
    "Android",
    "Unfolded",
  ],
  ["galaxy-s24", "Galaxy S24", 360, 780, 2024, "hole", "Samsung"],
  ["galaxy-s24-ultra", "Galaxy S24 Ultra", 384, 832, 2024, "hole", "Samsung"],
  ["galaxy-a17", "Galaxy A17", 412, 892, 2025, "notch", "Samsung"],
  ["infinix-hot-70", "Infinix Hot 70", 360, 788, 2026, "hole", "Infinix"],
  ["pixel-10", "Pixel 10", 412, 924, 2025, "hole", "Google"],
  ["pixel-10-pro", "Pixel 10 Pro", 410, 912, 2025, "hole", "Google"],
  [
    "pixel-10-fold",
    "Pixel 10 Pro Fold",
    412,
    901,
    2025,
    "hole",
    "Google",
    "Android",
    "Folded",
  ],
  ["galaxy-s26-ultra", "Galaxy S26 Ultra", 412, 891, 2026, "hole", "Samsung"],
  ["razr-70-ultra", "Razr 70 Ultra", 412, 1008, 2026, "hole", "Motorola"],
  ["moto-g87", "Moto G87", 424, 924, 2026, "hole", "Motorola"],
  ["pixel-11-pro", "Pixel 11 Pro", 410, 914, 2026, "hole", "Google"],
  ["pixel-11-pro-xl", "Pixel 11 Pro XL", 448, 997, 2026, "hole", "Google"],
  [
    "fold8",
    "Galaxy Fold8",
    416,
    657,
    2026,
    "hole",
    "Samsung",
    "Android",
    "Folded",
  ],
  [
    "fold8-open",
    "Galaxy Fold8",
    816,
    616,
    2026,
    "fold",
    "Samsung",
    "Android",
    "Unfolded",
  ],
  ["xiaomi-17", "Xiaomi 17", 406, 885, 2026, "hole", "Xiaomi"],
  ["xiaomi-17-ultra", "Xiaomi 17 Ultra", 400, 869, 2026, "hole", "Xiaomi"],
  ["xiaomi-17t", "Xiaomi 17T", 423, 919, 2026, "hole", "Xiaomi"],
  ["xiaomi-17t-pro", "Xiaomi 17T Pro", 427, 924, 2026, "hole", "Xiaomi"],
  ["redmi-note-17", "Redmi Note 17", 393, 871, 2026, "hole", "Xiaomi"],
  ["honor-600-pro", "Honor 600 Pro", 421, 909, 2026, "hole", "Honor"],
]);

const APPLE = rows("apple", "iOS", [
  ["iphone-5", "iPhone 5", 320, 568, 2012, "classic", "Apple"],
  ["iphone-se", "iPhone SE 2016", 320, 568, 2016, "classic", "Apple"],
  ["iphone-x", "iPhone X", 375, 812, 2017, "notch", "Apple"],
  ["iphone-xr", "iPhone XR", 414, 896, 2018, "notch", "Apple"],
  ["iphone-11", "iPhone 11", 414, 896, 2019, "notch", "Apple"],
  ["iphone-11-pro", "iPhone 11 Pro", 375, 812, 2019, "notch", "Apple"],
  ["iphone-11-pro-max", "iPhone 11 Pro Max", 414, 896, 2019, "notch", "Apple"],
  ["iphone-12-mini", "iPhone 12 mini", 375, 812, 2020, "notch", "Apple"],
  ["iphone-12", "iPhone 12", 390, 844, 2020, "notch", "Apple"],
  ["iphone-12-pro", "iPhone 12 Pro", 390, 844, 2020, "notch", "Apple"],
  ["iphone-12-pro-max", "iPhone 12 Pro Max", 428, 926, 2020, "notch", "Apple"],
  ["iphone-13-mini", "iPhone 13 mini", 375, 812, 2021, "notch", "Apple"],
  ["iphone-13", "iPhone 13", 390, 844, 2021, "notch", "Apple"],
  ["iphone-13-pro", "iPhone 13 Pro", 390, 844, 2021, "notch", "Apple"],
  ["iphone-13-pro-max", "iPhone 13 Pro Max", 428, 926, 2021, "notch", "Apple"],
  ["iphone-14", "iPhone 14", 390, 844, 2022, "notch", "Apple"],
  ["iphone-14-plus", "iPhone 14 Plus", 428, 926, 2022, "notch", "Apple"],
  ["iphone-14-pro", "iPhone 14 Pro", 393, 852, 2022, "island", "Apple"],
  ["iphone-14-pro-max", "iPhone 14 Pro Max", 430, 932, 2022, "island", "Apple"],
  ["iphone-15", "iPhone 15", 393, 852, 2023, "island", "Apple"],
  ["iphone-15-plus", "iPhone 15 Plus", 430, 932, 2023, "island", "Apple"],
  ["iphone-15-pro", "iPhone 15 Pro", 393, 852, 2023, "island", "Apple"],
  ["iphone-15-pro-max", "iPhone 15 Pro Max", 430, 932, 2023, "island", "Apple"],
  ["iphone-16", "iPhone 16", 393, 852, 2024, "island", "Apple"],
  ["iphone-16-plus", "iPhone 16 Plus", 430, 932, 2024, "island", "Apple"],
  ["iphone-16-pro", "iPhone 16 Pro", 402, 874, 2024, "island", "Apple"],
  ["iphone-16-pro-max", "iPhone 16 Pro Max", 440, 956, 2024, "island", "Apple"],
  ["iphone-17", "iPhone 17", 402, 874, 2025, "island", "Apple"],
  ["iphone-air", "iPhone Air", 420, 912, 2025, "island", "Apple"],
  ["iphone-17-pro", "iPhone 17 Pro", 402, 874, 2025, "island", "Apple"],
  ["iphone-17-pro-max", "iPhone 17 Pro Max", 440, 956, 2025, "island", "Apple"],
  ["iphone-18-pro", "iPhone 18 Pro", 402, 874, 2026, "island", "Apple"],
  ["iphone-18-pro-max", "iPhone 18 Pro Max", 440, 956, 2026, "island", "Apple"],
  [
    "iphone-duo",
    "iPhone Duo",
    466,
    678,
    2026,
    "hole",
    "Apple",
    "iOS",
    "Folded",
  ],
  [
    "iphone-duo-open",
    "iPhone Duo",
    890,
    626,
    2026,
    "fold",
    "Apple",
    "iOS",
    "Unfolded",
  ],
]);

const TABLETS = rows("tablet", "iPadOS", [
  ["ipad-mini", "iPad mini", 768, 1024, 2019, "classic-tablet", "Apple"],
  ["ipad-air-4", "iPad Air 4", 820, 1180, 2020, "tablet", "Apple"],
  ["ipad-pro-11", "iPad Pro 11″", 834, 1194, 2018, "tablet", "Apple"],
  [
    "galaxy-tab-s7",
    "Galaxy Tab S7",
    800,
    1280,
    2020,
    "tablet",
    "Samsung",
    "Android",
  ],
  ["ipad-a16", "iPad A16 11″", 820, 1180, 2025, "tablet", "Apple"],
  ["ipad-pro-13", "iPad Pro 13″", 1032, 1376, 2026, "tablet", "Apple"],
]);

const COMPUTERS = rows("computer", "macOS", [
  ["macbook-air", "MacBook Air", 1280, 800, 2020, "laptop", "Apple"],
  [
    "dell-latitude",
    "Dell Latitude 14″",
    1440,
    809,
    2021,
    "laptop",
    "Dell",
    "Windows",
  ],
  ["macbook-pro-16", "MacBook Pro M1 16″", 1728, 1117, 2021, "laptop", "Apple"],
  ["imac-24", "iMac 24″", 2048, 1152, 2021, "monitor", "Apple"],
  [
    "dell-e2222h",
    "Dell E2222H",
    1920,
    1080,
    undefined,
    "monitor",
    "Dell",
    "Windows",
  ],
  ["omnibook-5", "HP OmniBook 5", 1536, 960, 2026, "laptop", "HP", "Windows"],
  [
    "chromebook-14a",
    "Chromebook 14a",
    1366,
    768,
    2026,
    "laptop",
    "HP",
    "ChromeOS",
  ],
  [
    "thinkpad-p14s",
    "ThinkPad P14s Gen 6",
    1707,
    1067,
    2025,
    "laptop",
    "Lenovo",
    "Windows",
  ],
  ["macbook-neo", "MacBook Neo 13″", 1204, 753, 2026, "laptop", "Apple"],
  ["macbook-air-m5", "MacBook Air M5 13″", 1470, 956, 2026, "laptop", "Apple"],
  ["macbook-pro-m5", "MacBook Pro M5 16″", 1736, 1133, 2026, "laptop", "Apple"],
]);

const SPECIALS = rows("special", "Other", [
  [
    "watch-6",
    "Apple Watch Series 6",
    162,
    197,
    2020,
    "watch",
    "Apple",
    "watchOS",
  ],
  ["samsung-tv", "Samsung Smart TV", 1920, 1080, undefined, "tv", "Samsung"],
  ["kiosk", "Self-service kiosk", 1080, 1920, undefined, "kiosk", "Generic"],
  [
    "zebra-mc330",
    "Zebra MC330",
    480,
    800,
    undefined,
    "handheld",
    "Zebra",
    "Android",
  ],
  [
    "zebra-tc78",
    "Zebra TC78",
    412,
    818,
    undefined,
    "handheld",
    "Zebra",
    "Android",
  ],
  [
    "nspanel-pro",
    "Sonoff NSPanel Pro",
    480,
    480,
    undefined,
    "panel",
    "Sonoff",
    "Android",
  ],
  ["the-frame", "The Frame 4K TV", 1920, 1080, 2026, "tv", "Samsung"],
  [
    "studio-display",
    "Studio Display 27″",
    2560,
    1440,
    2026,
    "monitor",
    "Apple",
    "macOS",
  ],
  ["homeview", "Apple HomeView", 544, 544, 2026, "panel", "Apple"],
  [
    "tab-active5-pro",
    "Galaxy Tab Active5 Pro",
    1280,
    800,
    2026,
    "tablet",
    "Samsung",
    "Android",
  ],
  [
    "pax-a920",
    "PAX A920 Pro",
    360,
    720,
    undefined,
    "handheld",
    "PAX",
    "Android",
  ],
]);

export const DEVICES: readonly Device[] = [
  ...ANDROID,
  ...APPLE,
  ...TABLETS,
  ...COMPUTERS,
  ...SPECIALS,
];

export const DEVICE_GROUPS: readonly { id: DeviceGroup; label: string }[] = [
  { id: "apple", label: "Apple phones" },
  { id: "android", label: "Android phones" },
  { id: "tablet", label: "Tablets" },
  { id: "computer", label: "Computers" },
  { id: "special", label: "Specials" },
];

const BY_ID = new Map(DEVICES.map((device) => [device.id, device]));

/** A size of the user's, as a device like any other. */
export function customToDevice(custom: CustomDevice): Device {
  return {
    ...custom,
    brand: "Custom",
    os: "Other",
    form: "bare",
    group: "custom",
  };
}

/** Stands in for a device that is gone (a custom size that was deleted). */
const FREE_SIZE: Device = customToDevice({
  id: "free",
  name: "Free size",
  width: 390,
  height: 844,
});

/** The device behind `id`; a plain free-size frame when there is none. */
export function findDevice(
  id: string,
  custom: readonly CustomDevice[],
): Device {
  const known = BY_ID.get(id);
  if (known) return known;
  const own = custom.find((c) => c.id === id);
  return own ? customToDevice(own) : FREE_SIZE;
}

/** "Galaxy Fold8 · Folded" */
export const deviceName = (device: Device) =>
  device.note ? `${device.name} · ${device.note}` : device.name;

/** Laptops and TVs stand one way up only. */
export const canRotate = (device: Device) =>
  device.form !== "laptop" && device.form !== "tv";

/* ── The body around the page ───────────────────────────────────────── */

/** Room between the page and the body's edge, and the page's corners. */
export type Chrome = {
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** Corner radius of the page area; the body's is this plus the bezel. */
  radius: number;
};

const even = (bezel: number, radius: number): Chrome => ({
  top: bezel,
  right: bezel,
  bottom: bezel,
  left: bezel,
  radius,
});

const CHROME: Record<DeviceForm, Chrome> = {
  notch: even(12, 40),
  island: even(11, 48),
  hole: even(10, 30),
  classic: { top: 72, right: 14, bottom: 76, left: 14, radius: 2 },
  fold: even(12, 16),
  tablet: even(24, 16),
  "classic-tablet": { top: 64, right: 26, bottom: 68, left: 26, radius: 2 },
  laptop: even(16, 6),
  monitor: even(16, 4),
  tv: even(10, 2),
  watch: even(14, 34),
  kiosk: even(34, 4),
  handheld: { top: 44, right: 20, bottom: 92, left: 20, radius: 4 },
  panel: even(20, 14),
  bare: even(8, 6),
};

/** The body around `device`'s page, turned with it. */
export function chromeOf(device: Device, rotated: boolean): Chrome {
  const c = CHROME[device.form];
  // A quarter turn anticlockwise: the top ends up on the left.
  return rotated
    ? {
        top: c.right,
        right: c.bottom,
        bottom: c.left,
        left: c.top,
        radius: c.radius,
      }
    : c;
}

/** `device`'s page size, turned or not. */
export function deviceSize(device: Device, rotated: boolean) {
  return rotated
    ? { width: device.height, height: device.width }
    : { width: device.width, height: device.height };
}

/* ── Finding one ────────────────────────────────────────────────────── */

export const SIZE_CLASSES = [
  { id: "small", label: "Up to 480 px wide", min: 0, max: 480 },
  { id: "medium", label: "481 – 1024 px", min: 481, max: 1024 },
  { id: "large", label: "1025 – 1600 px", min: 1025, max: 1600 },
  { id: "huge", label: "Over 1600 px", min: 1601, max: Infinity },
] as const;

export type SizeClassId = (typeof SIZE_CLASSES)[number]["id"];

export type DeviceFilter = {
  query: string;
  os: string | null;
  brand: string | null;
  year: string | null;
  size: string | null;
};

export const NO_FILTER: DeviceFilter = {
  query: "",
  os: null,
  brand: null,
  year: null,
  size: null,
};

const unique = (values: string[]) => [...new Set(values)];

/** What each filter offers, from the list itself. */
export const FILTER_OPTIONS = {
  os: unique(DEVICES.map((d) => d.os)),
  brand: unique(DEVICES.map((d) => d.brand)).sort((a, b) => a.localeCompare(b)),
  year: unique(DEVICES.flatMap((d) => (d.year ? [String(d.year)] : []))).sort(
    (a, b) => Number(b) - Number(a),
  ),
};

/** Every word of the query must be in the name, brand, OS, year or size. */
export function matchesFilter(device: Device, filter: DeviceFilter) {
  if (filter.os && device.os !== filter.os) return false;
  if (filter.brand && device.brand !== filter.brand) return false;
  if (filter.year && String(device.year ?? "") !== filter.year) return false;
  if (filter.size) {
    const size = SIZE_CLASSES.find((s) => s.id === filter.size);
    if (size && (device.width < size.min || device.width > size.max)) {
      return false;
    }
  }
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = [
    device.name,
    device.note,
    device.brand,
    device.os,
    device.year,
    `${device.width}x${device.height}`,
    device.width,
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word.replace("×", "x")));
}

/* ── Quick picks ────────────────────────────────────────────────────── */

/** The devices offered without opening the list. */
export const QUICK_DEVICES = [
  { id: "phone", label: "Phone", device: "iphone-17" },
  { id: "tablet", label: "Tablet", device: "ipad-air-4" },
  { id: "laptop", label: "Laptop", device: "macbook-air" },
] as const;
