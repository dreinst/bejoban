/**
 * Skema Joi kelola pengguna. Dipakai route handler (lewat `validasi`) dan form klien (lewat `joiResolver`).
 * Aturan yang butuh data akun lain (owner aktif terakhir, akun sendiri) ada di aturan.ts dan dicek di server.
 */
import Joi from "joi";
import type {
  InputPenggunaBaru,
  InputPenggunaUbah,
  InputSandiPengguna,
  InputSandiSendiri,
} from "./tipe";

export const PANJANG_NAMA = 60;
export const PANJANG_USERNAME_MIN = 3;
export const PANJANG_USERNAME_MAKS = 40;
/** Sandi minimal 8 karakter. Form masuk tidak membatasi panjang supaya akun lama tetap bisa masuk. */
export const PANJANG_SANDI_MIN = 8;
/** bcrypt hanya membaca 72 byte pertama; sandi yang lebih panjang ditolak daripada dipotong diam-diam. */
export const PANJANG_SANDI_MAKS_BYTE = 72;

const POLA_USERNAME = /^[a-z0-9._-]+$/;
const PESAN_USERNAME = "Username hanya boleh huruf kecil, angka, titik, garis bawah, atau tanda minus";
const PESAN_CABANG = "Cabang wajib dipilih untuk admin";

const nama = Joi.string().trim().min(1).max(PANJANG_NAMA).label("Nama");

/** Username disimpan huruf kecil. Kolasi database juga tidak membedakan huruf besar, jadi "Rina" sama dengan "rina". */
const username = Joi.string()
  .trim()
  .lowercase()
  .min(PANJANG_USERNAME_MIN)
  .max(PANJANG_USERNAME_MAKS)
  .pattern(POLA_USERNAME)
  .label("Username")
  .messages({ "string.pattern.base": PESAN_USERNAME });

const peran = Joi.string().valid("owner", "admin").label("Peran");

const idCabang = Joi.number().integer().greater(0).label("Cabang").messages({ "number.base": PESAN_CABANG });

const sandi = (label: string) =>
  Joi.string()
    .min(PANJANG_SANDI_MIN)
    .custom((nilai: string, h) =>
      new TextEncoder().encode(nilai).length > PANJANG_SANDI_MAKS_BYTE ? h.error("string.maxBytes") : nilai,
    )
    .label(label)
    .messages({ "string.maxBytes": `{#label} terlalu panjang (maksimal ${PANJANG_SANDI_MAKS_BYTE} byte)` });

export const skemaPenggunaBaru = Joi.object<InputPenggunaBaru>({
  nama: nama.required(),
  username: username.required(),
  peran: peran.required(),
  // Admin wajib punya cabang. Owner tidak terikat cabang, jadi nilainya diabaikan dan disimpan null.
  cabangId: Joi.when("peran", {
    is: "admin",
    then: idCabang.required().messages({ "any.required": PESAN_CABANG }),
    otherwise: Joi.any().strip(),
  }),
  sandi: sandi("Kata sandi").required(),
});

export const skemaPenggunaUbah = Joi.object<InputPenggunaUbah>({
  nama,
  peran,
  cabangId: idCabang.allow(null),
  aktif: Joi.boolean().label("Status"),
})
  .min(1)
  .messages({ "object.min": "Kirim minimal satu perubahan" });

export const skemaSandiPengguna = Joi.object<InputSandiPengguna>({
  sandiBaru: sandi("Kata sandi baru").required(),
});

export const skemaSandiSendiri = Joi.object<InputSandiSendiri>({
  sandiLama: Joi.string().required().label("Kata sandi lama"),
  sandiBaru: sandi("Kata sandi baru")
    .required()
    .invalid(Joi.ref("sandiLama"))
    .messages({ "any.invalid": "Kata sandi baru harus berbeda dari kata sandi lama" }),
});
