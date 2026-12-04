import React from 'react';
import { PlusSheet } from './shell/PlusSheet';

interface QuickActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickActionsModal: React.FC<QuickActionsModalProps> = ({ isOpen, onClose }) => (
  <PlusSheet open={isOpen} onClose={onClose} />
);

export default QuickActionsModal;
