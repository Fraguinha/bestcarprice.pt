export const API_ENDPOINTS = {
  AUTH_STATUS: "/api/auth/status",
  LOGIN: "/api/auth/login",
  LOGOUT: "/api/auth/logout",
  CARS: "/api/cars",
  CARS_FEATURED: "/api/cars/featured",
  IMAGES: "/api/images",
};

export const SITE = {
  name: "Best Car Price",
  phone: "+351 918 011 973",
  phoneHref: "tel:+351918011973",
  email: "geral@bestcarprice.pt",
  emailHref: "mailto:geral@bestcarprice.pt",
  whatsapp: "https://wa.me/351918011973",
  location: "EN333-3, Lugar do Sítio do Vale N461-A - Vilarinho, 3680-323 Oliveira de Frades",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=40.7079647%2C-8.1750475",
  mapsEmbed: "https://www.google.com/maps?q=40.7079647%2C-8.1750475&hl=pt&z=15&output=embed",
};

export const FUEL_OPTIONS = [
  "Gasolina",
  "Diesel",
  "Elétrico",
  "Híbrido (Gasolina)",
  "Híbrido (Diesel)",
  "Híbrido Plug-In",
  "GPL",
  "GNC",
  "Hidrogénio",
  "Etanol",
];

export const TRANSMISSION_OPTIONS = ["Manual", "Automática"];

export const BODY_TYPE_OPTIONS = [
  "Citadino",
  "Utilitário",
  "Berlina",
  "Carrinha",
  "SUV",
  "Coupé",
  "Cabrio",
  "Monovolume",
  "Pick-up",
];

export const REGISTRATION_DATE_PATTERN = "(0[1-9]|1[0-2])/(?!0000)[0-9]{4}";
export const PHOTO_ACCEPT = "image/*,.heic,.heif,.hif,.avif,.dng,.jpg,.jpeg,.png,.webp,.tif,.tiff";
export const MAX_PHOTOS = 50;
