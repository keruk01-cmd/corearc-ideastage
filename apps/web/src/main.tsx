import GoogleGate from './GoogleGate';
import {hosted} from './hosted';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import SessionGate from './SessionGate';
import './style.css';
if(hosted && location.pathname==='/ideastage'){location.replace('/ideastage/'+location.search+location.hash);}else ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{hosted?<GoogleGate><SessionGate><App/></SessionGate></GoogleGate>:<SessionGate><App/></SessionGate>}</React.StrictMode>);
