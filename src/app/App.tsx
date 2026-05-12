import { RouterProvider } from 'react-router';
import { router } from './routes';
import { AuthProvider } from './context/AuthContext';
import { BadgeToastHost } from './components/BadgeToastHost';

export default function App() {
    return (
        <AuthProvider>
            <RouterProvider router={router} />
            <BadgeToastHost />
        </AuthProvider>
    );
}
