import { Anek_Latin } from "next/font/google";

/**
 * Anek is a multi-script family from Ek Type, Mumbai, with a Telugu companion.
 * Its digits all have one width, so columns of rupees line up, and its width
 * axis lets a figure look as squeezed as the money behind it.
 */
export const anek = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anek",
  display: "swap",
});
