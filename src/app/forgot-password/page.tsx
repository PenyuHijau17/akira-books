'use client';

// src/app/forgot-password/page.tsx
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertBanner, Button, Card, CardContent, Input, NoticeBox, Page, PageHeader, Section } from '@/components/ui';

export default function LupaSandiPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleKirim = async () => {
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/auth?action=lupa-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (result.success) {
        setSuccess(true);
        setLoading(false);
        const timer = setTimeout(() => router.push('/login'), 3000);
        return;
      }
      setError(result.error || 'Gagal');
      setLoading(false);
    } catch (err) {
      setError('Sistem error');
      setLoading(false);
    }
  };

  return (
    <Page>
      <PageHeader
        title="Lupa Kata Sandi?"
        subtitle="Masukkan email terdaftar untuk menerima bantuan pemulihan kata sandi."
      />

      {error && (
        <Section>
          <AlertBanner type="error" title="Gagal Mengirim" description={error} />
        </Section>
      )}
      {success && (
        <Section>
          <AlertBanner
            type="success"
            title="Tautan Terkirim"
            description="Jika email terdaftar, tautan pemulihan kata sandi akan dikirim."
          />
        </Section>
      )}

      <Section>
        <Card>
          <CardContent>
            <NoticeBox variant="info" className="mb-4">
              Masukkan email terdaftar pada akun Anda.
            </NoticeBox>
            <div className="space-y-4">
              <Input
                type="email"
                label="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contoh@domain.com"
              />
              <Button onClick={handleKirim} isLoading={loading} loadingText="Mengirim...">
                Kirim Tautan
              </Button>
            </div>
          </CardContent>
        </Card>
      </Section>
      <Section>
        <p className="text-center text-sm text-[var(--text-secondary)]">
          <a href="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">Masuk ke akun</a>
        </p>
      </Section>
    </Page>
  );
}