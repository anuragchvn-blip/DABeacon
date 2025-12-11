# Quick Start Guide - New Dashboard

## 🚀 Running the Dashboard

### Prerequisites
- Node.js 18+ installed
- PostgreSQL database running
- Environment variables configured

### Step 1: Install Dependencies (if not already done)
```powershell
# From project root
npm install

# Dashboard dependencies
cd dashboard
npm install
```

### Step 2: Start Backend
```powershell
# Terminal 1 - From project root
npm run dev
```
Backend will start on `http://localhost:3000`

### Step 3: Start Dashboard
```powershell
# Terminal 2 - From project root
cd dashboard
npm run dev
```
Dashboard will start on `http://localhost:3001`

### Step 4: Open in Browser
Navigate to: **http://localhost:3001**

---

## ✨ What's New

### Visual Changes
- **Professional Color Palette**: Replaced neon colors with sophisticated slate/brand blue
- **Bento Grid Layout**: High information density with modern card-based design
- **Real-time Charts**: TPS and Gas price charts with 30-point history
- **Smooth Animations**: Framer Motion powered transitions
- **Glass-morphism Effects**: Modern frosted glass aesthetic

### New Components
1. **TPSChart** - Area chart showing transactions per second trend
2. **GasChart** - Line chart showing base fee evolution
3. **SecurityTerminal** - Terminal-style security event log
4. **Enhanced StatsCard** - With sparkline visualizations
5. **Refined LiveFeed** - Professional block display
6. **Updated TransactionVisualizer** - Streamlined transaction cards

### Technical Improvements
- TypeScript strict mode compliant
- Responsive design (desktop, tablet, mobile)
- Optimized rendering performance
- Professional color system
- Modern animation library

---

## 🎨 Design Philosophy

Inspired by industry-leading platforms:
- **Vercel Dashboard** - Clean, minimal, professional
- **Linear** - Smooth animations, refined interactions
- **GitHub** - Information density, clear hierarchy

**Color Strategy**:
- ✅ Professional blues (brand palette)
- ✅ Semantic colors (emerald, amber, rose)
- ✅ Sophisticated grays (slate scale)
- ❌ No neon or overly bright colors
- ❌ No purple/magenta accents

---

## 📊 Dashboard Sections

### 1. Navigation Bar (Top)
- Connection status indicator
- Navigation links
- Brand identity

### 2. Stats Row
- **TPS**: Live transactions per second with sparkline
- **Gas Fee**: Current base fee in Gwei
- **Last Block**: Time since last block
- **Block Height**: Current block number

### 3. Left Column (8 cols)
- **TPS Chart**: Real-time area chart
- **Gas Chart**: Base fee line chart
- **Transaction Stream**: Recent transactions

### 4. Right Column (4 cols)
- **Live Blocks**: Recent block feed
- **Security Scanner**: Security event log

---

## 🛠️ Development

### Build for Production
```powershell
cd dashboard
npm run build
```

### Run Production Build
```powershell
npm start
```

### Check for Errors
```powershell
npm run lint
```

---

## 🔧 Troubleshooting

### Dashboard won't connect to backend
1. Ensure backend is running on port 3000
2. Check WebSocket connection in browser console
3. Verify CORS settings in backend

### Charts not updating
1. Check WebSocket connection status (indicator in navbar)
2. Verify backend is sending block data
3. Check browser console for errors

### Build fails
1. Delete `node_modules` and `.next` folder
2. Run `npm install` again
3. Run `npm run build`

### Styling looks broken
1. Ensure Tailwind CSS is compiling
2. Check `tailwind.config.ts` is correct
3. Clear browser cache

---

## 📁 File Structure

```
dashboard/
├── app/
│   ├── globals.css          # Global styles, glass-morphism
│   ├── layout.tsx           # Root layout
│   └── page.tsx             # Main dashboard page
├── components/
│   ├── charts/
│   │   ├── TPSChart.tsx     # TPS area chart
│   │   └── GasChart.tsx     # Gas line chart
│   ├── ui/
│   │   ├── Badge.tsx        # Status badges
│   │   └── Card.tsx         # Glass panel cards
│   ├── LiveFeed.tsx         # Block feed
│   ├── Navbar.tsx           # Top navigation
│   ├── SecurityTerminal.tsx # Security log
│   ├── StatsCard.tsx        # Stat cards with sparklines
│   └── TransactionVisualizer.tsx
├── lib/
│   └── utils.ts             # Utility functions
├── package.json
├── tailwind.config.ts       # New color palette
└── tsconfig.json
```

---

## 🎯 Key Features

### Real-time Updates
- WebSocket connection for live data
- Automatic chart updates every block
- Transaction stream updates
- Security event notifications

### Data Visualization
- 30-point TPS trend chart
- 30-point Gas price chart
- 12-point sparklines in stats
- Color-coded security events

### Professional UI
- Glass-morphism cards
- Smooth animations
- Responsive layout
- Hover effects
- Loading states

### Performance
- Efficient re-renders
- Optimized chart rendering
- Limited data history
- GPU-accelerated animations

---

## 📝 Notes

### Backend Compatibility
✅ No changes to backend API required
✅ All WebSocket messages compatible
✅ Existing endpoints work as-is

### Browser Support
- **Recommended**: Chrome 120+, Firefox 120+
- **Minimum**: Chrome 100, Firefox 100
- Safari 16+ (some degraded features)

### Known Issues
- Chart warnings during static build (normal, harmless)
- CSS compatibility warnings for older browsers (degrades gracefully)

---

## 🎓 Learning Resources

### Technologies Used
- **Next.js 14**: React framework
- **Recharts**: Chart library
- **Framer Motion**: Animation library
- **Tailwind CSS**: Utility-first CSS
- **TypeScript**: Type safety

### Relevant Docs
- [Recharts Documentation](https://recharts.org/)
- [Framer Motion](https://www.framer.com/motion/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Next.js](https://nextjs.org/docs)

---

## 💡 Tips

1. **Performance**: Keep data history limits in place
2. **Customization**: Edit `tailwind.config.ts` for theme changes
3. **Debugging**: Use React DevTools for component inspection
4. **Optimization**: Run `npm run build` to check bundle size

---

## 🆘 Support

If you encounter issues:
1. Check the console for errors
2. Review `DASHBOARD_OVERHAUL.md` for details
3. Check `VISUAL_GUIDE.md` for design specs
4. Verify backend is running and accessible

---

**Dashboard Version**: 2.0.0  
**Last Updated**: December 11, 2025  
**Status**: ✅ Production Ready
