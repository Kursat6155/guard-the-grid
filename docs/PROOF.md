# The lie that fits, and the cheapest way to stop it

Prerequisites: addition for part 1, vectors and matrices for parts 2 and 3, linear independence for parts 4 and 5.

## 1. An example you can do in your head

Three towns A, B and C are connected in a triangle. In the simplest model every town has a number, its *voltage angle*, and the power on a line is the difference of the two numbers. Let A = 50, B = 30, C = 0:

| Line | Meter shows |
| --- | ---: |
| A to B | 20 |
| B to C | 30 |
| A to C | 50 |

The third reading is the sum of the first two. So there is a check: if one meter breaks and shows 99, the sum is wrong and the alarm rings.

Now an attacker changes **two** readings: B to C becomes 70 and A to C becomes 90. The sum is right again. The control room sees 40 MW that do not exist, and the check is satisfied.

To stop this, lock two of the three meters, for example A to B and B to C. The third can still lie, but then the sum is wrong. Two locks are enough, and one is not.

## 2. The control room

In the linear ("DC") model, let $x$ hold the angles of all $n$ towns and let $z$ hold the readings of all $m$ meters:

$$z = Hx + e$$

Each row of $H$ belongs to one meter. A line meter reads $s(x_a - x_b)$. A town meter reads the sum of this over all its lines. The noise $e$ is small.

The control room looks for the state that fits best and measures what is left over:

$$\hat x = \arg\min_x \lVert z - Hx \rVert^2, \qquad J = \frac{\lVert z - H\hat x \rVert^2}{\sigma^2}$$

If $J$ is above a limit, the alarm rings. In the game the limit is the 99% point of the chi-square distribution.

## 3. Why the alarm stays quiet

Let the attacker add $a = Hc$ to the readings, for any vector $c$. Then

$$z + a = H(x + c) + e$$

This is exactly what an honest grid in the state $x + c$ would send. The best fit moves from $\hat x$ to $\hat x + c$ and the remainder does not change at all:

$$(z + Hc) - H(\hat x + c) = z - H\hat x$$

So $J$ is the same number as before. No limit, however strict, can help. Grid 5 of the game gives:

| Readings, with a largest change of 60 MW | Alarm value $J$ |
| --- | ---: |
| Honest | 12.1 |
| One false meter (each of the 19 in turn) | 89 to 887 |
| Hidden attack | 12.1 |
| **The alarm rings above** | 24.72 |

## 4. When is a defence safe?

A locked meter keeps its true reading. So the attacker needs a $c$ with $(Hc)_i = 0$ for every locked meter $i$. The attack is pointless if $c$ shifts all towns by the same amount, because then no reading changes.

Let $H_L$ contain the rows of the locked meters. All its rows give zero for a uniform shift, so its rank is at most $n - 1$.

**Theorem 1.** No hidden attack exists if and only if $H_L$ has rank $n - 1$.

**Proof.** With rank $n - 1$, the solutions of $H_L c = 0$ form a line, and that line consists of the uniform shifts. Nothing else is left for the attacker. With a smaller rank there is another solution $c$. In a connected grid with a meter on each line, a non-uniform $c$ changes at least one reading. That is a hidden attack. ∎

In words: **the locked meters alone must be enough to calculate the whole grid.** So at least $n - 1$ meters have to be locked, and with fewer there is always a hidden attack.

**A picture for line meters.** If only lines are locked, $H_L$ has rank $n - 1$ exactly when the locked lines connect all towns. The smallest such sets are the *spanning trees* of the grid. If the locked lines leave two groups apart, the attacker shifts one whole group against the other.

A town meter can also replace a line, and then the picture of a tree is no longer enough. That is why the later grids are harder.

## 5. The cheapest defence

**Rule.** Go through the meters from cheap to expensive. Lock a meter if its row is linearly independent of the rows that are already locked. Skip it otherwise.

**Theorem 2.** No safe defence is cheaper than the one this rule finds.

**Proof.** Every safe defence contains $n - 1$ independent rows, so compare two lists of $n - 1$ independent meters, both sorted by price: the rule's list $g_1, g_2, \dots$ and any other list $h_1, h_2, \dots$ Suppose that some $h_k$ is cheaper than $g_k$, and take the first such $k$.

The meters $h_1, \dots, h_k$ are $k$ independent rows. The meters $g_1, \dots, g_{k-1}$ span only $k - 1$ dimensions. So at least one $h_j$ with $j \le k$ is independent of $g_1, \dots, g_{k-1}$. Its price is at most that of $h_k$, so it is less than the price of $g_k$. But then the rule came to $h_j$ before $g_k$. At that moment it had locked only some of $g_1, \dots, g_{k-1}$, so $h_j$ was independent and the rule would have locked it. Contradiction.

So $g_k$ is never more expensive than $h_k$, for every $k$, and neither is the sum. ∎

Greedy rules usually fail. This one works because linear independence has the exchange property used in the proof. Such structures are called *matroids*. With line meters only, the rule is Kruskal's algorithm for the minimum spanning tree.

## 6. From the game to real grids

The game leaves out a lot:

- **Real grids are not linear.** Voltage, losses and reactive power add equations. Attacks and defences exist for that case too, but the simple rank condition is only a first approximation.
- **The attacker of the game knows everything** about the grid and reaches every unlocked meter. That is the worst case. A real attacker knows less.
- **Control rooms have more checks:** history, forecasts, breaker positions and people. The game has only the sum of squares.
- **A lock is perfect here.** In practice protection makes an attack harder and not impossible.
- **Partial protection has value too.** The game asks for complete safety. How to spend a budget that is too small is a different and much harder problem.

## Sources

- Y. Liu, P. Ning, M. K. Reiter, ["False data injection attacks against state estimation in electric power grids"](https://doi.org/10.1145/1653662.1653666), *ACM CCS* (2009): the attack of part 3.
- G. R. Krumpholz, K. A. Clements, P. W. Davis, ["Power System Observability: A Practical Algorithm Using Network Topology"](https://doi.org/10.1109/TPAS.1980.319578), *IEEE Transactions on Power Apparatus and Systems* PAS-99 (1980): when meters determine the whole grid, and spanning trees.

The results are known. This project adds a playable version, short proofs in one place and tests against an independent search.
