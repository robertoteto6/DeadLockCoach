import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CategoryModal from '../CategoryModal';

describe('CategoryModal', () => {
  const defaultProps = {
    isOpen: true,
    type: 'heroes',
    itemId: '123',
    categoryName: '',
    setCategoryName: vi.fn(),
    existingCategories: ['Meta', 'Favorites'],
    onSave: vi.fn(),
    onClose: vi.fn(),
  };

  it('does not render when isOpen is false', () => {
    render(<CategoryModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByText(/Asignar Categoría/)).not.toBeInTheDocument();
  });

  it('renders when isOpen is true', () => {
    render(<CategoryModal {...defaultProps} />);
    expect(screen.getByText(/Asignar Categoría/)).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    render(<CategoryModal {...defaultProps} />);
    const closeBtn = screen.getByText('✕');
    fireEvent.click(closeBtn);
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('calls onSave when save button is clicked', () => {
    render(<CategoryModal {...defaultProps} />);
    const saveBtn = screen.getByText('Guardar');
    fireEvent.click(saveBtn);
    expect(defaultProps.onSave).toHaveBeenCalled();
  });

  it('displays existing categories in datalist', () => {
    const { container } = render(<CategoryModal {...defaultProps} />);
    const datalist = container.querySelector('datalist');
    expect(datalist).toBeInTheDocument();
    expect(datalist.innerHTML).toContain('Meta');
    expect(datalist.innerHTML).toContain('Favorites');
  });
});
