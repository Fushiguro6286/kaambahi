// Fixed lines outside the P table that should also be pre-rendered (other languages, other screens).
export const SAATHI_BN = {
  listen: "আপনার সাথী জানতে চাইছেন, এই দিনে আপনারা একসাথে কাজ করেছিলেন কিনা। ঠিক হলে সবুজ হ্যাঁ বোতাম, না হলে লাল না বোতাম টিপুন।",
  thanks: "ধন্যবাদ! আপনার উত্তর পাঠানো হয়েছে।",
};

export const EXTRA_LINES: { lang: "hi" | "bn"; text: string }[] = [
  { lang: "bn", text: SAATHI_BN.listen },
  { lang: "bn", text: SAATHI_BN.thanks },
];
