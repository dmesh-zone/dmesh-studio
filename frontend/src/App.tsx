/*
 * Copyright 2026 Joao Vicente
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Flow from './Flow';

import './App.css';
import { Box, Tooltip, Typography, IconButton, Divider, Breadcrumbs, Alert, Snackbar } from '@mui/material';
import HubIcon from '@mui/icons-material/Hub';
import MenuIcon from '@mui/icons-material/Menu';
import KeyboardDoubleArrowLeftIcon from '@mui/icons-material/KeyboardDoubleArrowLeft';
import KeyboardDoubleArrowRightIcon from '@mui/icons-material/KeyboardDoubleArrowRight';
import { useConfigContext } from './hooks';
import SettingsIcon from '@mui/icons-material/Settings';
import { useThemeContext } from './ThemeContext';
import pages from './pages';
import YAML from 'yaml';
import * as MuiIcons from '@mui/icons-material';
import { getIcon } from './icons';
import ReactMarkdown from 'react-markdown';
import pageCustomisationMarkdown from '../../docs/CUSTOM_PAGES.md?raw';
import Banner from './banner';

const normalizePath = (path) => {
  const baseUrl = import.meta.env.BASE_URL || '/';
  return (baseUrl + path).replace(/\/\//g, '/');
};

function App() {
  const [navConfig, setNavConfig] = useState(null);
  const { updateConfig } = useConfigContext();
  
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  
  const parts = location.pathname.split('/').filter(Boolean);
  const currentEnv = searchParams.get('env') || localStorage.getItem('dmesh-selected-env') || 'Prod';
  const currentView = parts[0] || 'mesh';

  const [dynamicBreadcrumbs, setDynamicBreadcrumbs] = useState([]);

  useEffect(() => {
    const handleSetBreadcrumbs = (e) => {
        setDynamicBreadcrumbs(e.detail || []);
    };
    const handleNavigateToView = (e) => {
        if (e.detail?.viewId) {
            navigate(`/${e.detail.viewId}`);
        }
    };
    window.addEventListener('set-breadcrumbs', handleSetBreadcrumbs);
    window.addEventListener('navigate-to-view', handleNavigateToView);
    return () => {
        window.removeEventListener('set-breadcrumbs', handleSetBreadcrumbs);
        window.removeEventListener('navigate-to-view', handleNavigateToView);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
      // Clear dynamic breadcrumbs when view changes
      setDynamicBreadcrumbs([]);
  }, [currentView]);

  const [isExpanded, setIsExpanded] = useState(() => {
    const saved = localStorage.getItem('dmesh-nav-expanded');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const toggleExpanded = () => {
    setIsExpanded((prev) => {
      const next = !prev;
      localStorage.setItem('dmesh-nav-expanded', JSON.stringify(next));
      return next;
    });
  };
  const { mode, setPrimaryColor } = useThemeContext() as any;
  React.useEffect(() => {
    const applyTheme = async () => {
      let themeLink = document.getElementById('theme-link') as HTMLLinkElement;
      if (!themeLink) {
          themeLink = document.createElement('link') as HTMLLinkElement;
          themeLink.id = 'theme-link';
          themeLink.rel = 'stylesheet';
      }
      // Always append to head to ensure it's the last stylesheet, overriding index.css
      document.head.appendChild(themeLink);
      
      const baseUrl = import.meta.env.BASE_URL || '/';
      const customThemeUrl = `${baseUrl}themes/custom/${mode}-theme.css`.replace('//', '/');
      const baseThemeUrl = `${baseUrl}themes/base/${mode}-theme.css`.replace('//', '/');
      
      let finalUrl = baseThemeUrl;

      try {
        const response = await fetch(customThemeUrl, { method: 'HEAD' });
        if (response.ok) {
           const contentType = response.headers.get('content-type');
           if (contentType && contentType.includes('text/css')) {
               finalUrl = customThemeUrl;
           }
        }
      } catch (e) {
        console.warn('Could not check for custom theme', e);
      }

      themeLink.href = import.meta.env.DEV ? `${finalUrl}?t=${Date.now()}` : finalUrl;

      // Extract primary color to update MUI theme
      try {
        const cssResponse = await fetch(finalUrl);
        const cssText = await cssResponse.text();
        const match = cssText.match(/--primary-main:\s*(#[0-9a-fA-F]{3,6})/);
        if (match && match[1]) {
            setPrimaryColor(match[1]);
        } else {
            setPrimaryColor(null);
        }
      } catch (e) {
        console.warn('Could not parse CSS for primary color', e);
        setPrimaryColor(null);
      }
    };
    
    applyTheme();
  }, [mode, setPrimaryColor]);

  const [pageVisibility, setPageVisibility] = useState<Record<string, boolean>>({});

  useEffect(() => {
     const updateVisibility = () => {
         try {
             const stored = localStorage.getItem('dmesh-page-visibility');
             if (stored) setPageVisibility(JSON.parse(stored));
         } catch {
             setPageVisibility({});
         }
     };
     updateVisibility();
     window.addEventListener('nav-preferences-changed', updateVisibility);
     return () => window.removeEventListener('nav-preferences-changed', updateVisibility);
  }, []);



  React.useEffect(() => {
    Promise.all([
      fetch(normalizePath(`/config/base/config.yaml?t=${Date.now()}`)).then(r => r.ok ? r.text() : ''),
      fetch(normalizePath(`/config/custom/config.yaml?t=${Date.now()}`)).then(r => r.ok ? r.text() : '')
    ]).then(([configText, customConfigText]) => {
        let baseConfig = {};
        let customConfig = {};
        try { if (configText) baseConfig = YAML.parse(configText) || {}; } catch { /* ignore */ }
        try { if (customConfigText) customConfig = YAML.parse(customConfigText) || {}; } catch { /* ignore */ }
        
        const mergedNav = (customConfig as any).navigation || (baseConfig as any).navigation;
        setNavConfig(mergedNav);

        const mergedAppConfig = {
            ...(baseConfig as any).app,
            ...(customConfig as any).app,
        };
        updateConfig(mergedAppConfig);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [snackbar, setSnackbar] = React.useState({ open: false, message: '', duration: 3000 });
  React.useEffect(() => {
    const handleNotification = (e: any) => {
      setSnackbar({ open: true, message: e.detail.message, duration: e.detail.duration || 3000 });
    };
    window.addEventListener('show-notification', handleNotification);
    return () => window.removeEventListener('show-notification', handleNotification);
  }, []);

  const _renderContent = () => {
    let ActiveComponent = null;
    let activeSection = null;
    let activePage = null;
    
    if (navConfig) {
      for (const section of navConfig.sections) {
        const page = section.pages.find(p => p.id === currentView);
        if (page) {
          activeSection = section;
          activePage = page;
          if (pages[page.component]) {
            ActiveComponent = pages[page.component];
          }
          break;
        }
      }
    }

    return (
      <>
        {activeSection && activePage && (
          <Box sx={{ px: 4, pt: 1.5, pb: 0, flexShrink: 0 }}>
            <Breadcrumbs separator={<MuiIcons.NavigateNext fontSize="small" />} aria-label="breadcrumb">
              <Typography 
                variant="body2" 
                color="text.secondary"
                onClick={() => {
                  if (navConfig?.sections?.[0]?.pages?.[0]?.id) {
                    const freshEnv = localStorage.getItem('dmesh-selected-env') || currentEnv;
                    navigate(`/${navConfig.sections[0].pages[0].id}?env=${freshEnv}`);
                  }
                }}
                sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
              >
                Home
              </Typography>
              
              {/* Add active section if available */}
              {activeSection?.name && (
                  <Typography variant="body2" color="text.secondary">
                      {activeSection.name}
                  </Typography>
              )}
              
              <Typography 
                  variant="body2" 
                  color={dynamicBreadcrumbs.length > 0 ? "text.secondary" : "text.primary"} 
                  sx={{ fontWeight: dynamicBreadcrumbs.length > 0 ? 'normal' : 'bold' }}
              >
                {activePage.title}
              </Typography>
              
              {dynamicBreadcrumbs.map((crumb, idx) => (
                  <Typography 
                      key={idx} 
                      variant="body2" 
                      color={idx === dynamicBreadcrumbs.length - 1 ? "text.primary" : "text.secondary"} 
                      sx={{ fontWeight: idx === dynamicBreadcrumbs.length - 1 ? 'bold' : 'normal' }}
                  >
                      {crumb}
                  </Typography>
              ))}
            </Breadcrumbs>
          </Box>
        )}
        <Box sx={{ flexGrow: 1, overflow: 'auto', position: 'relative', height: '100%', width: '100%' }}>
          {ActiveComponent ? (
            <ActiveComponent isExpanded={isExpanded} />
          ) : (
            <Box sx={{ p: 4, height: '100%', overflow: 'auto' }}>
              <Box sx={{ 
                p: 4, 
                borderRadius: 2, 
                boxShadow: '0 4px 6px rgba(0,0,0,0.05)', 
                bgcolor: 'background.paper',
                '& h1, & h2, & h3': { mt: 0, mb: 2 },
                '& p': { mb: 2 },
                '& pre': { p: 2, bgcolor: 'rgba(0,0,0,0.05)', borderRadius: 1, overflowX: 'auto' }
              }}>
                <Alert severity="warning" sx={{ mb: 3 }}>
                  This page has not been implemented. Read on for how to add a custom page:
                </Alert>
                <ReactMarkdown>{pageCustomisationMarkdown}</ReactMarkdown>
              </Box>
            </Box>
          )}
        </Box>
      </>
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', overflow: 'hidden', bgcolor: 'var(--m3-surface, #f5f5f5)' }}>
      <Banner />
      <Box sx={{ display: 'flex', flexGrow: 1, overflow: 'hidden' }}>
        {/* Navigation Drawer/Rail */}
        <Box
        sx={{
          width: isExpanded ? 240 : 72,
          display: 'flex',
          flexDirection: 'column',
          borderRight: '1px solid',
          borderColor: mode === 'dark' ? '#333333' : '#cccccc',
          backgroundColor: mode === 'dark' ? '#000000' : '#ffffff',
          flexShrink: 0,
          transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          overflowX: 'hidden',
        }}
      >
        {/* Toggle Expand/Collapse Button - header row */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: isExpanded ? 'flex-end' : 'center',
            alignItems: 'center',
            px: isExpanded ? 1.5 : 0,
            height: 48,
            borderBottom: '1px solid',
            borderColor: mode === 'dark' ? '#333333' : '#cccccc',
            flexShrink: 0,
          }}
        >
          <IconButton 
            onClick={toggleExpanded}
            size="small"
            sx={{
              color: mode === 'dark' ? '#ffffff' : '#111111',
              borderRadius: 0,
              '&:hover': {
                backgroundColor: mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              }
            }}
          >
            {isExpanded ? <KeyboardDoubleArrowLeftIcon /> : <KeyboardDoubleArrowRightIcon />}
          </IconButton>
        </Box>

        {/* Navigation Items */}
        <Box sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, width: '100%', pt: 1 }}>
          {navConfig?.sections?.map((section, sIdx) => {
            const visiblePages = section.pages.filter((page: any) => {
                return pageVisibility[page.id] !== undefined ? pageVisibility[page.id] : (page.showByDefault !== false);
            });
            
            if (visiblePages.length === 0) return null;

            return (
            <React.Fragment key={sIdx}>
              {sIdx > 0 && (!section.name || section.name === "") && (
                <Divider sx={{ my: 1, borderColor: mode === 'dark' ? '#333333' : '#cccccc' }} />
              )}
              {isExpanded && section.name && section.name !== "" && (
                <Typography variant="overline" sx={{ px: 2, pt: 1, pb: 0.5, color: 'text.secondary', fontWeight: 'bold' }}>
                  {section.name}
                </Typography>
              )}
              {visiblePages.map((page) => {
                const IconComponent = getIcon(page.icon);
                return (
                  <Tooltip key={page.id} title={!isExpanded ? page.title : ""} placement="right">
                    <Box
                      onClick={() => {
                        const freshEnv = localStorage.getItem('dmesh-selected-env') || currentEnv;
                        navigate(`/${page.id}?env=${freshEnv}`);
                      }}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: isExpanded ? 'flex-start' : 'center',
                        cursor: 'pointer',
                        px: isExpanded ? 2.5 : 0,
                        height: 48,
                        borderLeft: currentView === page.id ? '3px solid' : '3px solid transparent',
                        borderColor: currentView === page.id ? (mode === 'dark' ? '#ffffff' : '#111111') : 'transparent',
                        backgroundColor: currentView === page.id
                          ? (mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)')
                          : 'transparent',
                        transition: 'all 0.15s ease',
                        '&:hover': {
                          backgroundColor: mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                        }
                      }}
                    >
                      <IconComponent 
                        sx={{ 
                          mr: isExpanded ? 2 : 0, 
                          color: mode === 'dark' ? '#ffffff' : '#111111',
                          fontSize: 22,
                          transition: 'margin 0.2s ease'
                        }} 
                      />
                      {isExpanded && (
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: currentView === page.id ? 700 : 400,
                            color: mode === 'dark' ? '#ffffff' : '#111111',
                            whiteSpace: 'nowrap',
                            opacity: isExpanded ? 1 : 0,
                            transition: 'opacity 0.2s ease',
                          }}
                        >
                          {page.title}
                        </Typography>
                      )}
                    </Box>
                  </Tooltip>
                );
              })}
            </React.Fragment>
          )})}
        </Box>
      </Box>

      {/* Main Content Area */}
      <Box sx={{ flexGrow: 1, height: '100%', overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
        {(() => {
          let ActiveComponent = null;
          let activeSection = null;
          let activePage = null;
          
          if (navConfig) {
            for (const section of navConfig.sections) {
              const page = section.pages.find(p => p.id === currentView);
              if (page) {
                activeSection = section;
                activePage = page;
                if (pages[page.component]) {
                  ActiveComponent = pages[page.component];
                }
                break;
              }
            }
          }

          return (
            <>
              {activeSection && activePage && (
                <Box sx={{ px: 4, pt: 1.5, pb: 0, flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Breadcrumbs separator={<MuiIcons.NavigateNext fontSize="small" />} aria-label="breadcrumb">
                    <Typography 
                      variant="body2" 
                      color="text.secondary"
                      onClick={() => {
                        if (navConfig?.sections?.[0]?.pages?.[0]?.id) {
                          const freshEnv = localStorage.getItem('dmesh-selected-env') || currentEnv;
                          navigate(`/${navConfig.sections[0].pages[0].id}?env=${freshEnv}`);
                        }
                      }}
                      sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                    >
                      Home
                    </Typography>
                    
                    {/* Add active section if available */}
                    {activeSection?.name && (
                        <Typography variant="body2" color="text.secondary">
                            {activeSection.name}
                        </Typography>
                    )}
                    
                    <Typography 
                        variant="body2" 
                        color={dynamicBreadcrumbs.length > 0 ? "text.secondary" : "text.primary"} 
                        sx={{ fontWeight: dynamicBreadcrumbs.length > 0 ? 'normal' : 'bold' }}
                    >
                      {activePage.title}
                    </Typography>
                    
                    {dynamicBreadcrumbs.map((crumb, idx) => (
                        <Typography 
                            key={idx} 
                            variant="body2" 
                            color={idx === dynamicBreadcrumbs.length - 1 ? "text.primary" : "text.secondary"} 
                            sx={{ fontWeight: idx === dynamicBreadcrumbs.length - 1 ? 'bold' : 'normal' }}
                        >
                            {crumb}
                        </Typography>
                    ))}
                  </Breadcrumbs>
                  <Box id="header-actions-portal" />
                </Box>
              )}
              <Box sx={{ flexGrow: 1, overflow: 'auto', position: 'relative', height: '100%', width: '100%' }}>
                {!navConfig ? (
                  null
                ) : ActiveComponent ? (
                  <ActiveComponent isExpanded={isExpanded} />
                ) : (
                  <Box sx={{ p: 4, height: '100%', overflow: 'auto' }}>
                    <Box sx={{ 
                      p: 4, 
                      borderRadius: 2, 
                      boxShadow: '0 4px 6px rgba(0,0,0,0.05)', 
                      bgcolor: 'background.paper',
                      '& h1, & h2, & h3': { mt: 0, mb: 2 },
                      '& p': { mb: 2 },
                      '& pre': { p: 2, bgcolor: 'rgba(0,0,0,0.05)', borderRadius: 1, overflowX: 'auto' }
                    }}>
                      <Alert severity="warning" sx={{ mb: 3 }}>
                        This page has not been implemented. Read on for how to add a custom page:
                      </Alert>
                      <ReactMarkdown>{pageCustomisationMarkdown}</ReactMarkdown>
                    </Box>
                  </Box>
                )}
              </Box>
            </>
          );
        })()}
      </Box>
      </Box>

      <Snackbar 
        open={snackbar.open} 
        autoHideDuration={snackbar.duration} 
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="info" onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default App;

