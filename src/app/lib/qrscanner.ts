import { registerPlugin } from '@capacitor/core';

export interface QrScannerPlugin {
    scan(): Promise<{ value: string }>;
}

export const QrScanner = registerPlugin<QrScannerPlugin>('QrScanner');
