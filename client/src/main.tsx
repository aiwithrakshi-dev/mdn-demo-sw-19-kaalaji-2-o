/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
try{if(localStorage.getItem('kaalaji-theme')==='dark')document.documentElement.classList.add('dark')}catch{}
const queryClient = new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false,staleTime:15000}}});
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={queryClient}><App/></QueryClientProvider>);
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
