import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { ModalAuth } from "@/components/auth/ModalAuth"

// Unit test tampilan modal auth terpadu (Tahap 14 — pembaruan UI).
// Memastikan tab Masuk/Daftar, tombol intip kata sandi, dan label 100%
// Bahasa Indonesia tetap ada tanpa perlu browser.

function render(props: Parameters<typeof ModalAuth>[0]) {
  const konsolError = vi.spyOn(console, "error").mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalAuth {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe("ModalAuth — tab Masuk", () => {
  it("menampilkan tab Masuk aktif, kolom sandi tersembunyi, dan tombol intip", () => {
    const html = render({ terbuka: true, modeAwal: "masuk", onTutup: () => {} })

    expect(html).toContain('role="tablist"')
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('id="tab-auth-masuk"')
    expect(html).toContain('id="tab-auth-daftar"')
    expect(html).toContain('id="panel-auth-masuk"')

    expect(html).toContain('type="password"')
    expect(html).toContain('Tampilkan kata sandi')
    expect(html).toContain("Masuk untuk menandai buku incaran")
    expect(html).toContain("Lupa kata sandi?")
    expect(html).toContain("Belum punya akun?")
  })

  it("tidak merender apa pun saat modal tertutup", () => {
    const html = render({ terbuka: false, modeAwal: "masuk", onTutup: () => {} })
    expect(html).toBe("")
  })
})

describe("ModalAuth — mode Lupa Kata Sandi", () => {
  it("menampilkan formulir OTP tahap email dan tombol kembali ke Masuk", () => {
    const html = render({ terbuka: true, modeAwal: "lupa", onTutup: () => {} })

    expect(html).toContain('id="panel-auth-lupa"')
    expect(html).toContain("Lupa Kata Sandi")
    expect(html).toContain("Kirim Kode OTP")
    expect(html).toContain('id="modal-lupa-email"')
    expect(html).toContain("Kembali ke Masuk")
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('id="panel-auth-masuk"')
  })
})

describe("ModalAuth — tab Daftar", () => {
  it("menampilkan formulir pendaftaran lengkap dengan konfirmasi sandi", () => {
    const html = render({ terbuka: true, modeAwal: "daftar", onTutup: () => {} })

    expect(html).toContain('id="panel-auth-daftar"')
    expect(html).toContain("Nama Lengkap")
    expect(html).toContain("Konfirmasi Kata Sandi")
    expect(html).toContain("Minimal 8 karakter.")
    expect(html).toContain("Daftar Akun")
    expect(html).toContain("Sudah punya akun?")
  })
})
