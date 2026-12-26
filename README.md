# Güneşe Komşu

![CI](https://github.com/sayhakilic61/gunese-komsu/actions/workflows/ci.yml/badge.svg)
![Lisans](https://img.shields.io/badge/Lisans-T%C3%BCm%20Haklar%C4%B1%20Sakl%C4%B1-8A2BE2)

Aynı evler, aynı paneller, aynı piller, aynı hava. Tek fark: birinde **herkes kendi başına**, ötekinde **herkes komşusuyla.** Güneşe Komşu, elektriğini paylaşan bir mahalleyi bir yıl boyunca saat saat yaşatır ve farkı gösterir.

**Dene:** https://sayhakilic61.github.io/gunese-komsu/

> **EN:** An animated energy-sharing neighbourhood. Two worlds with identical homes, panels, batteries and weather run for 8,760 hours; the only difference is sharing. Includes a three-day blackout where critical loads are served first. A simulation with stated assumptions, not a design tool.

![Öğle vakti; kesintinin ikinci akşamı kendi başına; aynı akşam komşusuyla](docs/ekran.png)

Örnek mahallede (İstanbul, 25 ev, 11 çatıda panel, 9 evde pil) paylaşmak, kendi elektriğini karşılama oranını benzetimde %23'ten %79'a çıkarıyor. Üç günlük yaz kesintisinde karanlık kalan ev-saat 1.277'den 77'ye iniyor.

## Nasıl çalışır?

```mermaid
flowchart LR
    A[Enlem + gün + saat] --> B[Güneş geometrisi<br/>açık gök + bulut]
    B --> C[Çatı üretimi]
    D[Ev tüketimi<br/>vardiyalı evler dahil] --> E{Saatlik denge}
    C --> E
    E --> F[Kendi başına:<br/>yalnız kendi pilin]
    E --> G[Komşusuyla:<br/>önce komşu, sonra piller]
    G --> H[Kesintide önce<br/>herkesin zorunlu yükü]
```

- Komşuya giden elektrikte %4 hat kaybı, pilde %10 çevrim kaybı hesaba katılır.
- **Enerji yoktan var olmaz:** giren ile çıkan enerjinin eşitliği 25 rastgele mahallede, kesintili ve kesintisiz, test edilir.

## Varsayımlar ve sınırlar

- Güneşin konumu enlemden hesaplanır. Bulutluluk oranları, tüketim eğrisi ve kayıplar **varsayımdır**, ölçüm değildir. Modelin yıllık üretimi şehre göre 1.300-1.530 kWh/kWp arasındadır.
- Gölge, çatı yönü, trafo ve kablo sınırları, maliyet ve tarifeler yoktur. Yatırım kararı için uzman ve ölçüm gerekir.
- Evler arasında elektrik paylaşmak izin, sayaç ve koruma düzeni ister. **Evler arasına kendin kablo çekme;** çarpılma ve yangın tehlikesi vardır.

## Güvenlik

Ağ bağlantısı CSP ile kapalıdır. Çerez ve yerel depolama kullanılmaz.

## Lisans

**Tüm Hakları Saklıdır.** Kod yalnızca görüntüleme ve inceleme içindir; yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz veya başka projelerde kullanılamaz. Ayrıntılar ve FSEK uyarısı: [LICENSE](LICENSE). Canlı sayfayı kullanmak serbesttir.
