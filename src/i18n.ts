export type Lang = 'tr' | 'en';
export const labels = {
  "tr": {
    "lab.drift.shapes": "Şekiller",
    "lab.drift.ring": "Halka",
    "lab.drift.square": "Kare",
    "lab.drift.heart": "Kalp",
    "lab.drift.flower": "Çiçek",
    "lab.drift.moon": "Hilal",
    "lab.drift.star": "Yıldız"
  },
  "en": {
    "lab.drift.shapes": "Shapes",
    "lab.drift.ring": "Ring",
    "lab.drift.square": "Square",
    "lab.drift.heart": "Heart",
    "lab.drift.flower": "Flower",
    "lab.drift.moon": "Crescent",
    "lab.drift.star": "Star"
  }
};
export const useTranslations = (lang: Lang) => (key: keyof typeof labels.en) => labels[lang][key];
