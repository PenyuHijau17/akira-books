// src/components/ui/index.ts
// Barrel export untuk semua komponen UI agar bisa di-import praktis dari @/components/ui

export { Button } from "./Button"
export { Input, Textarea, Select } from "./Input"
export { Card, CardHeader, CardContent, CardFooter } from "./Card"
export { Badge } from "./Badge"
export { AlertBanner } from "./AlertBanner"
export { Toast } from "./Toast"
export type { ToastProps, ToastVariant } from "./Toast"
export { NoticeBox } from "./NoticeBox"
export type { NoticeBoxProps, NoticeBoxVariant } from "./NoticeBox"
export type { PageHeaderProps } from "./PageHeader"
export { Modal } from "./Modal"
export { Page, PageHeader, Section, BookGrid, KELAS_KONTAINER } from "./base"
export {
  TabelGulir,
  Tabel,
  KepalaTabel,
  SelKepala,
  SelTabel,
} from "./base"