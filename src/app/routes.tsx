import { createHashRouter } from 'react-router';
import { Layout } from './components/Layout';
import { HomeScreen } from './components/screens/HomeScreen';
import { ScheduleScreen } from './components/screens/ScheduleScreen';
import { MaterialsScreen } from './components/screens/MaterialsScreen';
import { GroupsScreen } from './components/screens/GroupsScreen';
import { FriendsScreen } from './components/screens/FriendsScreen';
import { NotesScreen } from './components/screens/NotesScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { SubjectsScreen } from './components/screens/SubjectsScreen';
import { PresenceScreen } from './components/screens/PresenceScreen';
import { LoginScreen } from './components/screens/LoginScreen';
import { RegisterScreen } from './components/screens/RegisterScreen';
import { RequireAuth } from './components/RequireAuth';
import { DebugScreen } from './components/screens/DebugScreen';

export const router = createHashRouter([
    {
        path: '/login',
        Component: LoginScreen,
    },
    {
        path: '/register',
        Component: RegisterScreen,
    },
    {
        path: '/debug',
        Component: DebugScreen,
    },
    {
        path: '/',
        element: (
            <RequireAuth>
                <Layout />
            </RequireAuth>
        ),
        children: [
            { index: true, Component: HomeScreen },
            { path: 'schedule', Component: ScheduleScreen },
            { path: 'materials', Component: MaterialsScreen },
            { path: 'groups', Component: GroupsScreen },
            { path: 'friends', Component: FriendsScreen },
            { path: 'notes', Component: NotesScreen },
            { path: 'profile', Component: ProfileScreen },
            { path: 'subjects', Component: SubjectsScreen },
            { path: 'presence', Component: PresenceScreen },
        ],
    },
]);
