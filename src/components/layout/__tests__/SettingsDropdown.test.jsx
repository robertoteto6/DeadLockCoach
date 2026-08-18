import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SettingsDropdown from '../SettingsDropdown';

describe('SettingsDropdown', () => {
  const defaultProps = {
    isOpen: true,
    animating: true,
    colorblindMode: 'none',
    setColorblind: vi.fn(),
    fontSize: 'normal',
    onFontSizeChange: vi.fn(),
    highContrast: false,
    onContrastToggle: vi.fn(),
    reduceMotion: false,
    onReduceMotionToggle: vi.fn(),
    tourEnabled: true,
    onTourToggle: vi.fn(),
    onStartTour: vi.fn(),
    onClose: vi.fn(),
    settingsRef: { current: null },
  };

  it('renders correctly', () => {
    render(<SettingsDropdown {...defaultProps} />);
    expect(screen.getByText('Ajustes')).toBeInTheDocument();
    expect(screen.getByText('Accesibilidad')).toBeInTheDocument();
  });

  it('lets the user switch language', () => {
    render(<SettingsDropdown {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByText('Language')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Español' }));
    expect(screen.getByText('Ajustes')).toBeInTheDocument();
  });

  it('displays colorblind mode options', () => {
    render(<SettingsDropdown {...defaultProps} />);
    expect(screen.getByText('Modo daltónico:')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('calls onFontSizeChange when font size buttons are clicked', () => {
    render(<SettingsDropdown {...defaultProps} />);
    const smallBtn = screen.getByText('A-');
    fireEvent.click(smallBtn);
    expect(defaultProps.onFontSizeChange).toHaveBeenCalledWith('small');
  });

  it('toggles high contrast when checkbox is clicked', () => {
    render(<SettingsDropdown {...defaultProps} />);
    const checkbox = screen.getByRole('checkbox', { name: /alto contraste/i });
    fireEvent.click(checkbox);
    expect(defaultProps.onContrastToggle).toHaveBeenCalled();
  });
});
