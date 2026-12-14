import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('THE BEAUTY CANVAS Website', () => {
  it('renders brand wordmark, hero headline, and all 9 services without fabricated prices', async () => {
    render(<App />);

    expect(screen.getAllByText('THE BEAUTY CANVAS').length).toBeGreaterThan(0);
    expect(screen.getByText('Where Beauty Meets Artistry.')).toBeInTheDocument();
    expect(screen.getByText('Meet Your Artist')).toBeInTheDocument();

    const bridalHeadings = await screen.findAllByRole('heading', { name: 'Bridal Makeup' });
    expect(bridalHeadings.length).toBe(1);
    expect(screen.getByRole('heading', { name: 'Glass Skin Makeup' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Eyelash Extensions' })).toBeInTheDocument();
    expect(screen.getAllByText('Contact for pricing').length).toBe(9);
  });

  it('switches cleanly between English and Hindi while preserving booking form state', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Bridal Makeup' });

    const serviceSelect = screen.getByLabelText(/Service Requested/i) as HTMLSelectElement;
    fireEvent.change(serviceSelect, {
      target: { value: '00000000-0000-4000-8000-000000000001' },
    });

    const toggleButton = screen.getByRole('button', { name: /Switch language to Hindi/i });
    fireEvent.click(toggleButton);

    expect(screen.getByText('जहाँ सुंदरता कला से मिलती है।')).toBeInTheDocument();
    expect(screen.getByText('अपनी आर्टिस्ट से मिलें')).toBeInTheDocument();

    const hiServiceSelect = screen.getByLabelText(/वांछित सेवा/i) as HTMLSelectElement;
    expect(hiServiceSelect.value).toBe('00000000-0000-4000-8000-000000000001');
  });

  it('validates multi-step booking form before advancing to next step', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Bridal Makeup' });

    const continueBtn = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(continueBtn);

    expect(
      screen.getByText('Please select the service you are enquiring about.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Please choose a preferred appointment date.')
    ).toBeInTheDocument();
  });

  it('toggles between light and dark theme and persists preference', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Bridal Makeup' });

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    const themeToggle = screen.getByRole('button', { name: /Switch to dark theme/i });
    fireEvent.click(themeToggle);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('tbc_website_theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /Switch to light theme/i })).toBeInTheDocument();

    document.documentElement.classList.remove('dark');
  });
});
