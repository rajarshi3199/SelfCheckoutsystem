import React, { useState, useEffect, useRef } from 'react'
import {
  Container,
  Grid,
  Paper,
  Typography,
  Button,
  TextField,
  Box,
  Chip,
  Divider,
  IconButton,
  Snackbar,
  Alert,
  AppBar,
  Toolbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Card,
  CardContent,
  InputAdornment,
} from '@mui/material'
import {
  QrCodeScanner,
  CheckCircle,
  Delete,
  Add,
  Remove,
  ShoppingCart,
  Receipt,
} from '@mui/icons-material'
import axios from 'axios'
import './App.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

function App() {
  const [itemCodeInput, setItemCodeInput] = useState('')
  const [bill, setBill] = useState({ items: [], subtotal: 0, tax_amount: 0, total_amount: 0 })
  const [loading, setLoading] = useState(false)
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' })
  const [wsConnected, setWsConnected] = useState(false)
  const wsRef = useRef(null)
  const itemCodeInputRef = useRef(null)
  const sessionId = useRef(`session_${Date.now()}`)

  useEffect(() => {
    connectWebSocket()
    fetchBill()
    
    // Auto-focus on item code input
    if (itemCodeInputRef.current) {
      itemCodeInputRef.current.focus()
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  const connectWebSocket = () => {
    const wsUrl = import.meta.env.VITE_WS_URL || `ws://localhost:8000/ws?session_id=${sessionId.current}`
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      setWsConnected(true)
      console.log('WebSocket connected')
    }

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.type === 'bill_updated') {
        setBill(data.bill)
        // Play sound or show notification
        showSnackbar('Item added to bill', 'success')
      } else if (data.type === 'transaction_completed') {
        showSnackbar(`Transaction #${data.transaction_id} completed!`, 'success')
        clearBill()
      }
    }

    ws.onerror = (error) => {
      console.error('WebSocket error:', error)
      setWsConnected(false)
    }

    ws.onclose = () => {
      setWsConnected(false)
      // Attempt to reconnect after 3 seconds
      setTimeout(connectWebSocket, 3000)
    }
  }

  const fetchBill = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/bill`, {
        params: { session_id: sessionId.current }
      })
      setBill(response.data)
    } catch (error) {
      console.error('Error fetching bill:', error)
    }
  }

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity })
  }

  const handleScanItem = async () => {
    if (!itemCodeInput.trim()) {
      showSnackbar('Please enter an item code', 'warning')
      return
    }

    setLoading(true)
    try {
      const response = await axios.post(
        `${API_BASE}/api/scan`,
        {
          item_code: itemCodeInput.trim().toUpperCase(),
          quantity: 1
        },
        {
          params: { session_id: sessionId.current }
        }
      )
      
      setBill(response.data)
      setItemCodeInput('')
      
      // Auto-focus back on input
      if (itemCodeInputRef.current) {
        itemCodeInputRef.current.focus()
      }
    } catch (error) {
      showSnackbar(
        error.response?.data?.detail || 'Product not found',
        'error'
      )
      setItemCodeInput('')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveItem = async (itemCode, quantity = 1) => {
    try {
      const response = await axios.delete(
        `${API_BASE}/api/bill/item/${itemCode}`,
        {
          params: {
            session_id: sessionId.current,
            quantity: quantity
          }
        }
      )
      setBill(response.data)
    } catch (error) {
      showSnackbar('Error removing item', 'error')
    }
  }

  const handleIncreaseQuantity = async (itemCode) => {
    try {
      const response = await axios.post(
        `${API_BASE}/api/scan`,
        {
          item_code: itemCode,
          quantity: 1
        },
        {
          params: { session_id: sessionId.current }
        }
      )
      setBill(response.data)
    } catch (error) {
      showSnackbar('Error updating quantity', 'error')
    }
  }

  const clearBill = async () => {
    try {
      await axios.delete(`${API_BASE}/api/bill/clear`, {
        params: { session_id: sessionId.current }
      })
      setBill({ items: [], subtotal: 0, tax_amount: 0, total_amount: 0 })
      showSnackbar('Bill cleared', 'info')
    } catch (error) {
      showSnackbar('Error clearing bill', 'error')
    }
  }

  const handleCheckout = async () => {
    if (bill.items.length === 0) {
      showSnackbar('Bill is empty', 'warning')
      return
    }

    try {
      // Convert bill items to checkout format
      const checkoutItems = await Promise.all(
        bill.items.map(async (item) => {
          const productResponse = await axios.get(
            `${API_BASE}/api/products/item-code/${item.item_code}`
          )
          return {
            product_id: productResponse.data.id,
            quantity: item.quantity
          }
        })
      )

      const response = await axios.post(`${API_BASE}/api/checkout`, {
        items: checkoutItems
      })

      showSnackbar(
        `Checkout successful! Total: $${response.data.total_amount.toFixed(2)}`,
        'success'
      )
      
      // Bill will be cleared via WebSocket notification
    } catch (error) {
      showSnackbar(
        error.response?.data?.detail || 'Checkout failed',
        'error'
      )
    }
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleScanItem()
    }
  }

  const getTaxCategoryColor = (taxCategory) => {
    switch (taxCategory) {
      case 'non-taxable':
        return 'success'
      case 'standard':
        return 'warning'
      case 'high':
        return 'error'
      default:
        return 'default'
    }
  }

  const getTaxCategoryLabel = (taxRate) => {
    if (taxRate === 0) return 'No Tax'
    if (taxRate === 10) return 'Standard (10%)'
    if (taxRate === 25) return 'High (25%)'
    return `${taxRate}%`
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f5f5' }}>
      <AppBar position="static" elevation={2} sx={{ bgcolor: '#1976d2' }}>
        <Toolbar>
          <Receipt sx={{ mr: 2, fontSize: 32 }} />
          <Typography variant="h5" component="div" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            Self Checkout System
          </Typography>
          <Chip
            label={wsConnected ? 'Connected' : 'Disconnected'}
            color={wsConnected ? 'success' : 'error'}
            size="small"
            sx={{ mr: 2 }}
          />
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)' }}>
            Session: {sessionId.current.split('_')[1]}
          </Typography>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
        <Grid container spacing={3}>
          {/* Scanning Section */}
          <Grid item xs={12}>
            <Paper elevation={3} sx={{ p: 3, bgcolor: 'white' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                <QrCodeScanner sx={{ fontSize: 40, color: 'primary.main' }} />
                <Typography variant="h6" sx={{ flexGrow: 1 }}>
                  Scan Item Code
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <TextField
                  inputRef={itemCodeInputRef}
                  fullWidth
                  label="Enter Item Code"
                  variant="outlined"
                  value={itemCodeInput}
                  onChange={(e) => setItemCodeInput(e.target.value.toUpperCase())}
                  onKeyPress={handleKeyPress}
                  placeholder="e.g., ITEM001"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <QrCodeScanner />
                      </InputAdornment>
                    ),
                  }}
                  sx={{ flexGrow: 1 }}
                  autoFocus
                />
                <Button
                  variant="contained"
                  size="large"
                  onClick={handleScanItem}
                  disabled={loading || !itemCodeInput.trim()}
                  sx={{ px: 4, py: 1.5 }}
                  startIcon={loading ? <CircularProgress size={20} /> : <Add />}
                >
                  {loading ? 'Scanning...' : 'Scan'}
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="large"
                  onClick={clearBill}
                  disabled={bill.items.length === 0}
                  sx={{ px: 3 }}
                  startIcon={<Delete />}
                >
                  Clear
                </Button>
              </Box>
            </Paper>
          </Grid>

          {/* Bill Display */}
          <Grid item xs={12} md={8}>
            <Paper elevation={3} sx={{ bgcolor: 'white', overflow: 'hidden' }}>
              <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Receipt sx={{ fontSize: 28 }} />
                  Bill Receipt
                </Typography>
              </Box>
              
              {bill.items.length === 0 ? (
                <Box sx={{ p: 4, textAlign: 'center' }}>
                  <ShoppingCart sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                  <Typography variant="h6" color="text.secondary">
                    No items in bill
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Scan an item code to start
                  </Typography>
                </Box>
              ) : (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                        <TableCell sx={{ fontWeight: 'bold' }}>Item Code</TableCell>
                        <TableCell sx={{ fontWeight: 'bold' }}>Product Name</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 'bold' }}>Qty</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>Unit Price</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 'bold' }}>Tax</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>Line Total</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 'bold' }}>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {bill.items.map((item, index) => (
                        <TableRow
                          key={index}
                          sx={{
                            '&:hover': { bgcolor: '#f9f9f9' },
                            borderBottom: '1px solid #e0e0e0'
                          }}
                        >
                          <TableCell>
                            <Chip
                              label={item.item_code}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                              {item.name}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                              <IconButton
                                size="small"
                                onClick={() => handleRemoveItem(item.item_code, 1)}
                                color="error"
                              >
                                <Remove fontSize="small" />
                              </IconButton>
                              <Typography variant="body1" sx={{ minWidth: 30, textAlign: 'center', fontWeight: 'bold' }}>
                                {item.quantity}
                              </Typography>
                              <IconButton
                                size="small"
                                onClick={() => handleIncreaseQuantity(item.item_code)}
                                color="primary"
                              >
                                <Add fontSize="small" />
                              </IconButton>
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body1">
                              ${item.unit_price.toFixed(2)}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Chip
                              label={getTaxCategoryLabel(item.tax_rate)}
                              size="small"
                              color={item.tax_rate === 0 ? 'success' : item.tax_rate === 10 ? 'warning' : 'error'}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body1" sx={{ fontWeight: 'bold' }}>
                              ${item.line_total.toFixed(2)}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              (Tax: ${item.tax_amount.toFixed(2)})
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <IconButton
                              size="small"
                              onClick={() => handleRemoveItem(item.item_code, item.quantity)}
                              color="error"
                            >
                              <Delete />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Paper>
          </Grid>

          {/* Totals and Checkout */}
          <Grid item xs={12} md={4}>
            <Paper
              elevation={3}
              sx={{
                bgcolor: 'white',
                p: 3,
                position: 'sticky',
                top: 20,
                height: 'fit-content'
              }}
            >
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold', mb: 3 }}>
                Bill Summary
              </Typography>
              
              <Divider sx={{ my: 2 }} />

              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography variant="body1" color="text.secondary">
                    Subtotal:
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 500 }}>
                    ${bill.subtotal.toFixed(2)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography variant="body1" color="text.secondary">
                    Tax Amount:
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 500 }}>
                    ${bill.tax_amount.toFixed(2)}
                  </Typography>
                </Box>
                <Divider sx={{ my: 2 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                    Total Amount:
                  </Typography>
                  <Typography
                    variant="h5"
                    sx={{ fontWeight: 'bold', color: 'primary.main' }}
                  >
                    ${bill.total_amount.toFixed(2)}
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  fullWidth
                  onClick={handleCheckout}
                  disabled={bill.items.length === 0}
                  sx={{ py: 1.5, fontSize: '1.1rem' }}
                  startIcon={<CheckCircle />}
                >
                  Complete Checkout
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="medium"
                  fullWidth
                  onClick={clearBill}
                  disabled={bill.items.length === 0}
                  startIcon={<Delete />}
                >
                  Clear Bill
                </Button>
              </Box>

              <Box sx={{ mt: 3, p: 2, bgcolor: '#f5f5f5', borderRadius: 1 }}>
                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                  <strong>Item Count:</strong> {bill.items.length} items
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  <strong>Total Items:</strong> {bill.items.reduce((sum, item) => sum + item.quantity, 0)} units
                </Typography>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default App
