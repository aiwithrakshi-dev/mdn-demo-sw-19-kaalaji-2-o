/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { z } from "zod";
const common = new Set(["password123", "password1234", "password12345", "qwerty12345", "1234567890", "1111111111", "welcome1234", "letmein1234", "administrator1"]);
export const newPasswordSchema = z.string().min(10, "Use at least 10 characters.").max(128, "Use no more than 128 characters.")
  .refine(value => /[a-z]/i.test(value) && /\d/.test(value), "Include a letter and a number.")
  .refine(value => !common.has(value.toLowerCase()), "Choose a less common password.");
