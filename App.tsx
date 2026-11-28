import React from 'react';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AppProvider} from './src/store/AppContext';
import {RootNavigator} from './src/navigation/RootNavigator';
import {COLORS} from './src/theme';
export default function App(){return <SafeAreaProvider><AppProvider><StatusBar barStyle="dark-content" backgroundColor={COLORS.background}/><RootNavigator/></AppProvider></SafeAreaProvider>;}
