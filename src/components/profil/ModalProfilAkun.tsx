'use client'

// src/components/profil/ModalProfilAkun.tsx
// Profil akun sebagai modal pop-up yang dibuka dari avatar navbar (atau /account).
//
// Dua mode tampilan:
// - "lihat" (awal): kartu identitas vertikal rata tengah — foto profil, nama,
//   email, lencana khusus admin, nomor WhatsApp, dan tombol Edit Profil.
// - "edit": form foto profil (unggah dengan pemotong 1:1 atau link URL beserta
//   potongannya), Nama Lengkap, dan Nomor WhatsApp, dengan tombol Batal dan
//   Simpan Perubahan.
//
// Potongan foto dari link URL (zoom + geser) disimpan di server sehingga
// AvatarPengguna di navbar menampilkan potongan yang sama.
// 100% Bahasa Indonesia; Mode Gelap & Cerah; tanpa data modal/laba (GR-03).

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  Modal,
  NoticeBox,
} from '@/components/ui'
import { AvatarPengguna } from '@/components/AvatarPengguna'
import { PemotongAvatar, PratinjauAvatarUrl } from '@/components/profil/PemotongAvatar'
import {
  EVENT_PROFIL_BERUBAH,
  validasiAvatar,
  validasiUrlGambarAvatar,
} from '@/lib/avatar'
import { cropAvatarPengguna, normalkanCropAvatar, type CropAvatar } from '@/lib/cropAvatar'

export type PenggunaProfil = {
  id: string
  email: string
  name: string | null
  whatsapp?: string | null
  avatarUrl: string | null
  avatarCropZoom?: number | null
  avatarCropX?: number | null
  avatarCropY?: number | null
  role: string
}

type Props = {
  terbuka: boolean
  onTutup: () => void
  /** Data awal dari Header; modal tetap memuat ulang agar selalu segar. */
  pengguna?: PenggunaProfil | null
}

type Pesan = { teks: string; sukses: boolean } | null
type ModeTampilan = 'lihat' | 'edit'

function labelPeran(peran: string): string {
  if (peran === 'ADMIN_UTAMA') return 'Admin Utama'
  if (peran === 'ADMIN_BIASA') return 'Admin'
  if (peran === 'CUSTOMER') return 'Pelanggan'
  return 'Pengunjung'
}

export function ModalProfilAkun({ terbuka, onTutup, pengguna }: Props) {
  const [memuat, setMemuat] = useState(false)
  const [modeTampilan, setModeTampilan] = useState<ModeTampilan>('lihat')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [crop, setCrop] = useState<CropAvatar | null>(null)
  const [peran, setPeran] = useState('')
  const [menyimpan, setMenyimpan] = useState(false)
  const [sedangFoto, setSedangFoto] = useState(false)
  const [pesan, setPesan] = useState<Pesan>(null)
  const [modeFoto, setModeFoto] = useState<'unggah' | 'url'>('unggah')
  const [urlGambar, setUrlGambar] = useState('')
  const [pratinjauCrop, setPratinjauCrop] = useState<string | null>(null)
  const inputFoto = useRef<HTMLInputElement>(null)

  const muat = useCallback(async () => {
    setMemuat(true)
    setPesan(null)
    try {
      const res = await fetch('/api/auth', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      const akun: PenggunaProfil | null = data?.user ?? null
      if (!akun) {
        onTutup()
        return
      }
      setNama(akun.name || '')
      setEmail(akun.email || '')
      setWhatsapp(akun.whatsapp || '')
      setAvatarUrl(akun.avatarUrl || null)
      setCrop(cropAvatarPengguna(akun))
      setPeran(akun.role)
      setUrlGambar(
        akun.avatarUrl && akun.avatarUrl.startsWith('https://') ? akun.avatarUrl : ''
      )
      setModeFoto('unggah')
      setModeTampilan('lihat')
    } catch {
      setPesan({ teks: 'Gagal memuat profil. Silakan coba lagi.', sukses: false })
    } finally {
      setMemuat(false)
    }
  }, [onTutup])

  useEffect(() => {
    if (terbuka) void muat()
  }, [terbuka, muat])

  // Bersihkan URL objek pratinjau agar tidak menumpuk memori browser.
  useEffect(() => {
    return () => {
      if (pratinjauCrop) URL.revokeObjectURL(pratinjauCrop)
    }
  }, [pratinjauCrop])

  function beritahuProfilBerubah() {
    window.dispatchEvent(new Event(EVENT_PROFIL_BERUBAH))
  }

  async function simpanProfil(event: React.FormEvent) {
    event.preventDefault()
    if (menyimpan) return
    setMenyimpan(true)
    setPesan(null)
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'updateProfile', nama, whatsapp }),
      })
      const hasil = await res.json().catch(() => null)
      if (!res.ok || !hasil?.success) {
        throw new Error(hasil?.error || 'Gagal menyimpan perubahan profil')
      }
      setNama(hasil.user?.name || nama)
      setWhatsapp(hasil.user?.whatsapp || '')
      setAvatarUrl(hasil.user?.avatarUrl ?? avatarUrl)
      setCrop(cropAvatarPengguna(hasil.user))
      setPesan({ teks: 'Perubahan profil berhasil disimpan.', sukses: true })
      setModeTampilan('lihat')
      beritahuProfilBerubah()
    } catch (error) {
      setPesan({
        teks: error instanceof Error && error.message ? error.message : 'Gagal menyimpan profil',
        sukses: false,
      })
    } finally {
      setMenyimpan(false)
    }
  }

  function batalkanEdit() {
    if (menyimpan || sedangFoto) return
    // Muat ulang dari server agar nama/WhatsApp yang belum disimpan dibuang.
    void muat()
  }

  function pilihBerkas(event: React.ChangeEvent<HTMLInputElement>) {
    const berkas = event.target.files?.[0]
    event.target.value = ''
    if (!berkas) return
    setPesan(null)
    if (pratinjauCrop) URL.revokeObjectURL(pratinjauCrop)
    setPratinjauCrop(URL.createObjectURL(berkas))
  }

  async function unggahFoto(berkas: File) {
    setSedangFoto(true)
    setPesan(null)
    try {
      const bytes = new Uint8Array(await berkas.arrayBuffer())
      const cek = validasiAvatar({ size: berkas.size, type: berkas.type, bytes })
      if (!cek.valid) throw new Error(cek.alasan || 'Foto profil tidak valid.')

      const bentuk = new FormData()
      bentuk.append('file', berkas)
      const res = await fetch('/api/account/avatar', { method: 'POST', body: bentuk })
      const hasil = await res.json().catch(() => null)
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menyimpan foto profil')

      setAvatarUrl(hasil.avatarUrl)
      setCrop(null)
      setUrlGambar('')
      setPesan({ teks: 'Foto profil berhasil diperbarui.', sukses: true })
      beritahuProfilBerubah()
    } catch (error) {
      setPesan({
        teks: error instanceof Error && error.message ? error.message : 'Gagal menyimpan foto profil',
        sukses: false,
      })
    } finally {
      setSedangFoto(false)
      setPratinjauCrop(null)
    }
  }

  async function simpanUrlFoto() {
    const cek = validasiUrlGambarAvatar(urlGambar)
    if (!cek.valid || !cek.url) {
      setPesan({ teks: cek.alasan || 'Link gambar tidak valid.', sukses: false })
      return
    }
    setSedangFoto(true)
    setPesan(null)
    try {
      const res = await fetch('/api/account/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Sertakan potongan 1:1 (zoom + geser) agar foto tidak kembali penuh.
        body: JSON.stringify({ avatarUrl: cek.url, crop }),
      })
      const hasil = await res.json().catch(() => null)
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menyimpan link foto')

      setAvatarUrl(hasil.avatarUrl || cek.url)
      setCrop(normalkanCropAvatar(hasil.crop) ?? crop)
      setUrlGambar(hasil.avatarUrl || cek.url)
      setPesan({ teks: 'Link foto profil berhasil disimpan.', sukses: true })
      beritahuProfilBerubah()
    } catch (error) {
      setPesan({
        teks: error instanceof Error && error.message ? error.message : 'Gagal menyimpan link foto',
        sukses: false,
      })
    } finally {
      setSedangFoto(false)
    }
  }

  async function hapusFoto() {
    if (sedangFoto) return
    setSedangFoto(true)
    setPesan(null)
    try {
      const res = await fetch('/api/account/avatar', { method: 'DELETE' })
      const hasil = await res.json().catch(() => null)
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menghapus foto profil')
      setAvatarUrl(null)
      setCrop(null)
      setUrlGambar('')
      setModeFoto('unggah')
      setPesan({ teks: 'Foto profil berhasil dihapus.', sukses: true })
      beritahuProfilBerubah()
    } catch (error) {
      setPesan({
        teks: error instanceof Error && error.message ? error.message : 'Gagal menghapus foto profil',
        sukses: false,
      })
    } finally {
      setSedangFoto(false)
    }
  }

  const urlPratinjauSah = validasiUrlGambarAvatar(urlGambar)
  const adalahAdmin = peran === 'ADMIN_UTAMA' || peran === 'ADMIN_BIASA'
  const namaTampil = nama || (memuat ? 'Memuat profil…' : 'Nama belum diisi')

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title="Profil Akun"
      size="lg"
    >
      <div className="grid gap-5">
        {pesan && (
          <AlertBanner
            type={pesan.sukses ? 'success' : 'error'}
            description={pesan.teks}
            autoDismissMs={pesan.sukses ? 3500 : undefined}
            onClose={() => setPesan(null)}
          />
        )}

        {modeTampilan === 'lihat' ? (
          /* ===== Mode Lihat Profil: kartu vertikal rata tengah ===== */
          <section aria-label="Identitas akun" className="grid gap-4">
            <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-6 text-center">
              <AvatarPengguna
                nama={nama}
                avatarUrl={avatarUrl}
                crop={crop}
                ukuran="besar"
              />

              <div className="min-w-0">
                <p className="m-0 break-words font-serif text-lg font-semibold text-[var(--text-primary)]">
                  {namaTampil}
                </p>
                <p className="m-0 mt-0.5 break-all text-sm text-[var(--text-secondary)]">
                  {email || 'Email belum tersedia'}
                </p>
                {adalahAdmin && (
                  <div className="mt-2">
                    <Badge variant={peran === 'ADMIN_UTAMA' ? 'success' : 'info'}>
                      {labelPeran(peran)}
                    </Badge>
                  </div>
                )}
              </div>

              <div className="w-full border-t border-[var(--border-subtle)] pt-3">
                <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Nomor WhatsApp
                </p>
                <p className="m-0 mt-0.5 text-sm text-[var(--text-primary)]">
                  {whatsapp || 'Belum diisi'}
                </p>
              </div>

              <Button
                type="button"
                onClick={() => setModeTampilan('edit')}
                className="w-full"
                disabled={memuat}
              >
                Edit Profil
              </Button>
            </div>
          </section>
        ) : (
          /* ===== Mode Edit Profil: foto + nama + WhatsApp ===== */
          <>
            <section aria-label="Foto profil" className="grid gap-3">
              <div>
                <h4 className="m-0 font-serif text-base text-[var(--text-primary)]">
                  Foto Profil
                </h4>
                <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
                  Unggah foto lalu atur potongan persegi 1:1, atau tempel link gambar https
                  beserta potongannya.
                </p>
              </div>

              {pratinjauCrop ? (
                <PemotongAvatar
                  url={pratinjauCrop}
                  nama={nama}
                  sedangProses={sedangFoto}
                  onBatal={() => setPratinjauCrop(null)}
                  onSelesai={unggahFoto}
                />
              ) : (
                <>
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Cara menambahkan foto profil"
                  >
                    <Button
                      type="button"
                      variant={modeFoto === 'unggah' ? 'primary' : 'secondary'}
                      onClick={() => setModeFoto('unggah')}
                      className="px-3 py-1.5 text-xs"
                    >
                      Unggah Foto
                    </Button>
                    <Button
                      type="button"
                      variant={modeFoto === 'url' ? 'primary' : 'secondary'}
                      onClick={() => setModeFoto('url')}
                      className="px-3 py-1.5 text-xs"
                    >
                      Link URL Gambar
                    </Button>
                  </div>

                  {modeFoto === 'unggah' ? (
                    <div className="grid gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
                      <input
                        ref={inputFoto}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={pilihBerkas}
                        className="hidden"
                        aria-label="Pilih foto profil"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => inputFoto.current?.click()}
                          className="px-3 py-1.5 text-xs"
                        >
                          Pilih Foto
                        </Button>
                        {avatarUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={hapusFoto}
                            disabled={sedangFoto}
                            className="px-3 py-1.5 text-xs"
                          >
                            Hapus Foto
                          </Button>
                        )}
                      </div>
                      <p className="m-0 text-[11px] text-[var(--text-muted)]">
                        JPG, PNG, atau WEBP • maksimal 2 MB. Foto otomatis dipotong persegi.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
                      <Input
                        label="Link Gambar"
                        type="url"
                        inputMode="url"
                        placeholder="https://contoh.com/foto.jpg"
                        value={urlGambar}
                        onChange={(event) => {
                          setUrlGambar(event.target.value)
                          // Link baru berarti potongan lama tidak berlaku.
                          setCrop(null)
                        }}
                        helperText="Gunakan link gambar https yang dapat diakses publik."
                      />
                      {urlPratinjauSah.valid && urlPratinjauSah.url ? (
                        <PratinjauAvatarUrl
                          url={urlPratinjauSah.url}
                          nama={nama}
                          cropAwal={crop}
                          onCropChange={setCrop}
                        />
                      ) : (
                        <NoticeBox variant="muted" className="text-xs">
                          Pratinjau 1:1 muncul setelah link gambar diisi dengan benar.
                        </NoticeBox>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={simpanUrlFoto}
                          disabled={sedangFoto || !urlPratinjauSah.valid}
                          isLoading={sedangFoto}
                          loadingText="Menyimpan..."
                          className="px-3 py-1.5 text-xs"
                        >
                          Simpan Link Foto
                        </Button>
                        {avatarUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={hapusFoto}
                            disabled={sedangFoto}
                            className="px-3 py-1.5 text-xs"
                          >
                            Hapus Foto
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            <form id="form-profil-akun" onSubmit={simpanProfil} className="grid gap-4" noValidate>
              <Input
                id="nama-profil"
                aria-label="Nama Lengkap"
                label="Nama Lengkap"
                value={nama}
                onChange={(event) => setNama(event.target.value)}
                placeholder="Nama lengkap"
                autoComplete="name"
              />
              <Input
                id="whatsapp-profil"
                aria-label="Nomor WhatsApp"
                label="Nomor WhatsApp"
                type="tel"
                value={whatsapp}
                onChange={(event) => setWhatsapp(event.target.value)}
                placeholder="+628xxxxxxxxxx"
                autoComplete="tel"
              />
            </form>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={batalkanEdit}
                disabled={menyimpan || sedangFoto}
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="form-profil-akun"
                isLoading={menyimpan}
                loadingText="Menyimpan..."
                disabled={sedangFoto || Boolean(pratinjauCrop)}
              >
                Simpan Perubahan
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

export default ModalProfilAkun
