export interface User {
  id: string;
  username?: string;
  email?: string;
  phone?: string;
  passwordHash?: string;
  energyBalance: number;
  status: 'active' | 'disabled' | 'frozen';
  role: 'admin' | 'user' | 'app_user';
  createdAt: string;
  updatedAt: string;
}