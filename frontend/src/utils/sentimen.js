// Label model AI yang berlawanan dengan bintang pembeli tidak ditampilkan apa adanya (bintang 3 dibiarkan).
export const bertentangan = (rating, label) => (rating >= 4 && label === 'negatif') || (rating <= 2 && label === 'positif')
