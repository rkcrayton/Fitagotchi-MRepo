import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createAppStorage } from './persistStorage';
import {LoginState} from "@/types";

interface LoginStore extends LoginState {
    setEmail: (email: string) => void;
    setPassword: (password: string) => void;
    checkLoggedIn: (isLoggedIn: boolean) => void;
    setHydrated: (_hasHydrated: boolean) => void;

}

export const useLoginStore = create<LoginStore>()(

    persist((
        set,get)=>({
            email: '',
            password: '',
            isLoggedIn: false,
            _hasHydrated: false,
            setEmail: (email: string) => {
                set({email});
            },
            setPassword: (password: string) => {
                set({password})
            },
            checkLoggedIn: (isLoggedIn: boolean) => {
                set({isLoggedIn});
            },
            setHydrated:(value: boolean) => {
                set({_hasHydrated:value});
            }
        }),

        {
            name: 'login-storage',
            storage: createAppStorage(),
            partialize: (state) => ({
                email: state.email,
                password: state.password,
                // isLoggedIn is not persisted — it starts as false each launch
                // until real auth is wired up
            }),
            onRehydrateStorage: () => {
                return (state, error) => {
                    if (error) {
                        // Storage can be unavailable (private browsing, a failed
                        // SSR pass on web). Log it, but still mark the store as
                        // hydrated — otherwise the root layout waits forever and
                        // the whole app renders a blank screen.
                        console.warn('[loginStore] rehydration failed', error);
                    }
                    useLoginStore.getState().setHydrated(true);
                };
            }
        }

    ),

);