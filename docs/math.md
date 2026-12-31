# The maths

## Cutting out the right part of a screenshot

A page measures in CSS pixels and a screenshot in screen pixels. Their ratio is

$$s_x=\frac{\text{screenshot width}}{\text{page width}}$$

and every corner of your selection is multiplied by it. On a screen with 150% scaling a box at $(100,200)$ is found at $(150,300)$. The result is cut to the picture's edges, so a selection past the edge still works.

## Making it smaller

$$s=\min\left(1,\frac{\text{longest side allowed}}{\max(w,h)}\right)$$

Both sides are multiplied by the same $s$, so nothing is distorted, and the 1 means small pictures are never blown up. Half the side is a quarter of the pixels.

## Space

A picture stored as text (base64) uses 4 characters for 3 bytes, so it is 33% larger than the file.
